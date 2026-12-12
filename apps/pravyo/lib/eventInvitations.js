import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import User from "@/models/User";
import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/devicePush";
import { findAudienceSchoolIds, schoolMatchesAudience } from "@/lib/schoolAudience";

const OPEN_INVITATION_STATUSES = ["PENDING", "APPROVED", "DISAPPROVED"];

export async function notifyOrganizerEventUpdate(event, { kind = "SCHOOL_APPROVED", schoolName = "A school" } = {}) {
  if (event?.ownerType !== "ORGANIZER") return { sent: 0 };
  const organizerId = String(event.ownerId || event.createdBy || "");
  if (!organizerId) return { sent: 0 };

  const reviewApproved = kind === "REVIEW_APPROVED";
  const reviewRejected = kind === "REVIEW_REJECTED";
  const declined = kind === "SCHOOL_DISAPPROVED";
  return sendAccountPush(
    { role: "ORGANIZER", accountIds: [organizerId] },
    {
      notificationId: `organizer-event-${kind.toLowerCase()}-${String(event._id)}-${organizerId}-${schoolName}`,
      title: reviewApproved
        ? "Your event was approved"
        : declined
        ? `${schoolName} declined your event`
        : reviewRejected
        ? "Your event needs changes"
        : `${schoolName} accepted your event`,
      body: reviewApproved
        ? "Matching schools can now see the invitation and respond."
        : declined
        ? "Open your event page to review the school response."
        : reviewRejected
        ? "Praavyo has not approved this event. Open your event page for the next step."
        : "A school accepted your invitation. Open your event page to see the update.",
      href: "/organizer/events",
      schoolId: null,
    }
  );
}

// Audience rules live in lib/schoolAudience.js (shared with talent opportunities).
export function eventTargetsSchool(event, school) {
  return schoolMatchesAudience(school, event?.targeting || {});
}

export function isPublishablePlatformEvent(event) {
  if (!event) return false;
  return (
    event.eventScope === "PLATFORM" &&
    event.status === "APPROVED" &&
    event.lifecycleStatus === "ACTIVE" &&
    event.visibility !== "PRIVATE"
  );
}

async function getTargetSchoolIds(event) {
  if (!isPublishablePlatformEvent(event)) return [];
  return findAudienceSchoolIds(event.targeting || {});
}

export async function syncEventSchoolInvitations(eventOrId, options = {}) {
  const event =
    typeof eventOrId === "object" && eventOrId?._id
      ? eventOrId
      : await Event.findById(eventOrId);

  if (!event) {
    return { invitedSchools: 0, withdrawnSchools: 0 };
  }

  if (!isPublishablePlatformEvent(event)) {
    const withdrawn = await EventSchoolInvitation.updateMany(
      {
        event: event._id,
        status: { $in: OPEN_INVITATION_STATUSES },
      },
      {
        $set: {
          status: "WITHDRAWN",
          reason: "Event is no longer published for school invitations.",
        },
      }
    );

    return {
      invitedSchools: 0,
      withdrawnSchools: withdrawn.modifiedCount || 0,
    };
  }

  const schoolIds = await getTargetSchoolIds(event);
  const now = new Date();

  if (schoolIds.length === 0) {
    return { invitedSchools: 0, withdrawnSchools: 0 };
  }

  // Schools invited again after a system withdrawal hear about it like new ones.
  const reinvited = await EventSchoolInvitation.find({
    event: event._id, school: { $in: schoolIds }, status: "WITHDRAWN",
  }).distinct("school");

  const written = await EventSchoolInvitation.bulkWrite(
    schoolIds.map((schoolId) => ({
      updateOne: {
        filter: { event: event._id, school: schoolId },
        update: {
          $setOnInsert: {
            event: event._id,
            school: schoolId,
            status: "PENDING",
            notifiedAt: now,
            createdBy: options.createdBy || event.createdBy || null,
          },
          $set: {
            eventTitleSnapshot: event.title || "",
          },
        },
        upsert: true,
      },
    }))
  );

  // Re-invite schools whose invitation was system-withdrawn (e.g. the event was
  // previously cancelled or unpublished) now that it is published again. School
  // decisions (APPROVED / DISAPPROVED) are deliberately left untouched.
  await EventSchoolInvitation.updateMany(
    { event: event._id, school: { $in: schoolIds }, status: "WITHDRAWN" },
    { $set: { status: "PENDING", notifiedAt: now, reason: "" } }
  );

  // Ring each newly invited school once (owner, 2026-11-23: new events reach
  // everyone they are for). Best-effort: invitations are already saved.
  const newlyInvited = [
    ...Object.keys(written?.upsertedIds || {}).map((index) => schoolIds[Number(index)]),
    ...reinvited,
  ].filter(Boolean).map(String);
  if (newlyInvited.length) {
    const notificationRows = [...new Set(newlyInvited)].map((schoolId) => ({
      targetRole: "SCHOOL_ADMIN",
      school: schoolId,
      category: "EVENT",
      type: "EVENT",
      priority: "ACTION",
      title: `New platform event: ${event.title || "Event"}`,
      message: "Your school is invited. Open Platform Events to accept or decline.",
      href: "/school/dashboard?tab=platform-events",
      entityId: String(event._id),
      dedupeKey: `event-invitation-${String(event._id)}-school-${schoolId}`,
      metadata: { eventId: String(event._id), action: "EVENT_INVITATION" },
    }));
    const writtenNotifications = await UserNotification.bulkWrite(
      notificationRows.map((notification) => ({
        updateOne: {
          filter: { dedupeKey: notification.dedupeKey },
          update: { $setOnInsert: notification },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    const insertedIds = Object.values(writtenNotifications?.upsertedIds || {});
    if (insertedIds.length) {
      const createdNotifications = await UserNotification.find({ _id: { $in: insertedIds } }).lean();
      await pushUserNotifications(createdNotifications);
    }
  }

  const withdrawn = await EventSchoolInvitation.updateMany(
    {
      event: event._id,
      school: { $nin: schoolIds },
      status: { $in: ["PENDING", "APPROVED"] },
    },
    {
      $set: {
        status: "WITHDRAWN",
        reason: "School is no longer in the target audience for this event.",
      },
    }
  );

  return {
    invitedSchools: schoolIds.length,
    withdrawnSchools: withdrawn.modifiedCount || 0,
  };
}

export async function ensureSchoolInvitationsForPublishedEvents(schoolId) {
  if (!schoolId) return { ensured: 0 };

  const [school, events] = await Promise.all([
    User.findOne({ _id: schoolId, role: "SCHOOL_ADMIN" })
      .select("_id province district municipality")
      .lean(),
    Event.find({
      eventScope: "PLATFORM",
      status: "APPROVED",
      lifecycleStatus: "ACTIVE",
      visibility: { $ne: "PRIVATE" },
    })
      .select("_id title createdBy targeting")
      .lean(),
  ]);
  const targetedEvents = events.filter((event) => eventTargetsSchool(event, school));

  if (targetedEvents.length === 0) return { ensured: 0 };

  const now = new Date();

  await EventSchoolInvitation.bulkWrite(
    targetedEvents.map((event) => ({
      updateOne: {
        filter: { event: event._id, school: schoolId },
        update: {
          $setOnInsert: {
            event: event._id,
            school: schoolId,
            status: "PENDING",
            notifiedAt: now,
            createdBy: event.createdBy || null,
          },
          $set: {
            eventTitleSnapshot: event.title || "",
          },
        },
        upsert: true,
      },
    }))
  );

  return { ensured: targetedEvents.length };
}

/**
 * Single source of truth for "may a student self-register for this event?".
 *
 * - SCHOOL event: the owner school set registrationMode = DIRECT at the event level.
 * - PLATFORM event: the student's school must have APPROVED the invitation AND
 *   flipped on studentSelfRegistration for that school.
 *
 * Pass the school's EventSchoolInvitation (or its plain fields) for platform events.
 */
export function isStudentSelfRegistrationAllowed(event, invitation = null) {
  if (!event) return false;

  // Team events are always school-managed (the school controls the roster).
  const isTeam =
    String(event.participationFormat || "").toUpperCase() === "TEAM" ||
    Boolean(event.minTeamSize) ||
    Boolean(event.maxTeamSize);
  if (isTeam) return false;

  if (event.eventScope === "SCHOOL") {
    return event.registrationMode === "DIRECT";
  }

  // PLATFORM event — gated by the per-school invitation.
  return (
    String(invitation?.status || "").toUpperCase() === "APPROVED" &&
    Boolean(invitation?.studentSelfRegistration)
  );
}

export async function ensureSchoolInvitationForEvent(eventId, schoolId) {
  if (!eventId || !schoolId) return null;

  await ensureSchoolInvitationsForPublishedEvents(schoolId);

  return EventSchoolInvitation.findOne({
    event: eventId,
    school: schoolId,
    status: { $ne: "WITHDRAWN" },
  });
}
