import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import User from "@/models/User";
import { sendAccountPush } from "@pravyo/core/webPush";

const ACTIVE_SCHOOL_STATUSES = ["APPROVED", "SUBSCRIBED"];
const OPEN_INVITATION_STATUSES = ["PENDING", "APPROVED", "DISAPPROVED"];
const text = (value) => String(value || "").trim().toLowerCase();
const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

export function eventTargetsSchool(event, school) {
  const targeting = event?.targeting || {};
  const reachType = String(targeting.reachType || "NATIONWIDE").toUpperCase();
  const schoolId = String(school?._id || school || "");
  if (reachType === "SELECTED_SCHOOLS") {
    return (targeting.selectedSchools || []).some((id) => String(id) === schoolId);
  }
  if (reachType === "PROVINCE") return text(school?.province) === text(targeting.province);
  if (reachType === "DISTRICT") return text(school?.district) === text(targeting.district);
  if (reachType === "MUNICIPALITY") return text(school?.municipality) === text(targeting.municipality);
  return true;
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
  const targeting = event.targeting || {};
  const reachType = String(targeting.reachType || "NATIONWIDE").toUpperCase();
  const query = {
    role: "SCHOOL_ADMIN",
    status: { $in: ACTIVE_SCHOOL_STATUSES },
  };
  if (reachType === "SELECTED_SCHOOLS") query._id = { $in: targeting.selectedSchools || [] };
  if (reachType === "PROVINCE" && targeting.province) query.province = { $regex: `^${escapeRegex(targeting.province)}$`, $options: "i" };
  if (reachType === "DISTRICT" && targeting.district) query.district = { $regex: `^${escapeRegex(targeting.district)}$`, $options: "i" };
  if (reachType === "MUNICIPALITY" && targeting.municipality) query.municipality = { $regex: `^${escapeRegex(targeting.municipality)}$`, $options: "i" };
  const schools = await User.find(query)
    .select("_id")
    .lean();

  return schools.map((school) => school._id);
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
    await sendAccountPush(
      { role: "SCHOOL_ADMIN", accountIds: [...new Set(newlyInvited)] },
      {
        notificationId: `event-invitation-${String(event._id)}`,
        title: `New platform event: ${event.title || "Event"}`,
        body: "Your school is invited. Open Platform Events to accept or decline.",
        href: "/school/dashboard?tab=platform-events",
      }
    ).catch((error) => console.error("[eventInvitations] push failed:", error.message));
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
