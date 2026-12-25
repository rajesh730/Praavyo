import { sendAccountPush } from "@pravyo/platform/webPush";
import { notifyOrganizer } from "@/lib/notifications/organizerInbox";
import { isOrganizerTraining } from "@/lib/trainings/trainingHost";

/**
 * Alerts between Praavyo and an organisation, and from schools to whoever
 * runs a training. An organisation has a bell (organizerInbox.js). Praavyo has
 * none: what waits for it is a durable list (Approvals, Talent Organisers),
 * and these ring the device about it.
 * Best-effort: an alert failure never undoes the action behind it.
 */
const idOf = (value) => String(value?._id || value || "");

export const ADMIN_REVIEW_HREF = "/admin/dashboard?tab=approvals";
export const ORGANIZER_HREF = {
  EVENT: "/organizer/events",
  TRAINING: "/organizer/trainings",
  OPPORTUNITY: "/organizer/talent-discovery?tab=opportunities",
  INTRODUCTION: "/organizer/talent-discovery?tab=invitations",
};
const LABEL = { EVENT: "event", TRAINING: "training", OPPORTUNITY: "opportunity", INTRODUCTION: "introduction request" };

async function quietly(work) {
  try {
    return await work();
  } catch (error) {
    console.error("[organizerNotifications] alert failed:", error.message);
    return { sent: 0 };
  }
}

/** An organisation sent something for approval: ring every Super Admin. */
export function notifyAdminsOfOffer({ kind, id, title, organizerName }) {
  return quietly(() =>
    sendAccountPush(
      { role: "SUPER_ADMIN" },
      {
        notificationId: `organizer-offer-${kind.toLowerCase()}-${idOf(id)}-${Date.now()}`,
        title: `New ${LABEL[kind]} to approve`,
        body: `${organizerName || "An organisation"}: ${title}. Schools see nothing until you approve it.`,
        href: ADMIN_REVIEW_HREF,
        schoolId: null,
      }
    )
  );
}

/** An organisation asks to join Praavyo: ring every Super Admin. */
export function notifyAdminsOfApplication({ id, organizationName, district }) {
  return quietly(() =>
    sendAccountPush(
      { role: "SUPER_ADMIN" },
      {
        notificationId: `organizer-application-${idOf(id)}`,
        title: "New organisation wants to join",
        body: [organizationName, district].filter(Boolean).join(", "),
        href: "/admin/talent-organizers",
        schoolId: null,
      }
    )
  );
}

/** Praavyo decided: tell the organisation, with the reason when rejected. */
export function notifyOrganizerOfDecision({ kind, id, title, organizerId, approved, reason = "" }) {
  return notifyOrganizer({
    organizerId,
    category: { EVENT: "EVENT", TRAINING: "TRAINING" }[kind] || "INQUIRY",
    title: approved ? `Approved: ${title}` : `Not approved: ${title}`,
    message: approved
      ? kind === "INTRODUCTION"
        ? "Your request was passed on. You will hear when it is answered."
        : "Matching schools have been told and can join now."
      : `Reason: ${reason}`,
    href: ORGANIZER_HREF[kind],
    entityId: id,
  });
}

/** A school registered, or sent its attendance: tell whoever runs the training. */
export function notifyTrainingHost(training, { kind, schoolName, registrationId, count = 0 }) {
  const byOrganizer = isOrganizerTraining(training);
  const organizer = idOf(training.organizer);
  if (byOrganizer && !organizer) return Promise.resolve({ sent: 0 });
  const people = `${count} ${training.audience === "TEACHERS" ? "teacher" : "student"}${count === 1 ? "" : "s"}`;
  const attendance = kind === "ATTENDANCE";
  const title = attendance ? `Attendance received: ${training.title}` : `${schoolName || "A school"} joined ${training.title}`;
  const body = attendance
    ? `${schoolName || "A school"} sent its attendance: ${people} present. Issue the certificates.`
    : `${people} registered.`;
  if (byOrganizer) {
    return notifyOrganizer({ organizerId: organizer, category: "TRAINING", title, message: body, href: ORGANIZER_HREF.TRAINING, entityId: training });
  }
  return quietly(() =>
    sendAccountPush({ role: "SUPER_ADMIN" }, {
      notificationId: `training-${kind.toLowerCase()}-${idOf(registrationId)}-${Date.now()}`,
      title,
      body,
      href: "/admin/dashboard?tab=events&kind=trainings",
      schoolId: null,
    })
  );
}
