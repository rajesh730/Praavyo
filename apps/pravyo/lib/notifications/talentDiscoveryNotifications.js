import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { sendAccountPush } from "@pravyo/platform/webPush";

const idOf = (value) => String(value?._id || value || "");
const clean = (value, fallback = "") => String(value || fallback).replace(/\s+/g, " ").trim();

/**
 * Talent Discovery alerts are deliberately best-effort. The request or
 * approval is already authoritative in Mongo; a push outage must never undo
 * that state change.
 */
export async function notifyTalentSchoolOfRequest(request) {
  const schoolId = idOf(request?.school);
  if (!schoolId || !request?._id) return { sent: 0 };

  try {
    const row = await UserNotification.create({
      targetRole: "SCHOOL_ADMIN",
      recipientUser: schoolId,
      school: schoolId,
      category: "INQUIRY",
      type: "INQUIRY",
      title: "New talent opportunity request",
      message: `An organiser is interested in a student talent in ${clean(request.item, "this talent")}. Review the request before sharing it with the student.`,
      href: "/school/dashboard?tab=talent-discovery",
      entityId: idOf(request._id),
      dedupeKey: `talent-discovery-school-${idOf(request._id)}`,
      metadata: { requestId: idOf(request._id), action: "REQUEST_CREATED" },
    });
    return pushUserNotifications([row]);
  } catch (error) {
    console.error("[talentDiscoveryNotifications] school alert failed:", error.message);
    return { sent: 0 };
  }
}

export async function notifyTalentStudentOfRequest(request, { approved = true } = {}) {
  const studentId = idOf(request?.student);
  const schoolId = idOf(request?.school);
  if (!studentId || !schoolId || !request?._id) return { sent: 0 };

  try {
    const row = await UserNotification.create({
      targetRole: "STUDENT",
      recipientStudent: studentId,
      school: schoolId,
      category: "INQUIRY",
      type: "INQUIRY",
      title: approved ? "A talent opportunity is waiting" : "Talent opportunity declined",
      message: approved
        ? `Review the opportunity “${clean(request.opportunityTitle, "new opportunity")}” in your Talent Discovery settings.`
        : `The school did not forward the opportunity “${clean(request.opportunityTitle, "new opportunity")}”.`,
      href: "/student/journey?section=talent#talent-discovery",
      entityId: idOf(request._id),
      dedupeKey: `talent-discovery-student-${idOf(request._id)}-${approved ? "approved" : "declined"}`,
      metadata: { requestId: idOf(request._id), action: approved ? "SCHOOL_APPROVED" : "SCHOOL_DECLINED" },
    });
    return pushUserNotifications([row]);
  } catch (error) {
    console.error("[talentDiscoveryNotifications] student alert failed:", error.message);
    return { sent: 0 };
  }
}

/** Notify the verified organiser without exposing the student's identity. */
export async function notifyTalentOrganizerOfSchoolDecision(request, { approved = true } = {}) {
  const organizerId = idOf(request?.organizer);
  if (!organizerId || !request?._id) return { sent: 0 };

  try {
    return sendAccountPush(
      { role: "ORGANIZER", accountIds: [organizerId] },
      {
        notificationId: `talent-discovery-organizer-${idOf(request._id)}-${approved ? "approved" : "declined"}`,
        title: approved ? "School approved your talent request" : "School declined your talent request",
        body: approved
          ? `Your request for ${clean(request.item, "a student talent")} was forwarded for student review.`
          : `Your request for ${clean(request.item, "a student talent")} was not forwarded by the school.`,
        href: "/organizer/talent-discovery",
        // This is a cross-organisation alert; never show a school's logo.
        schoolId: null,
      }
    );
  } catch (error) {
    console.error("[talentDiscoveryNotifications] organiser alert failed:", error.message);
    return { sent: 0 };
  }
}

/** The student decided, so the organiser can continue the conversation. */
export async function notifyTalentOrganizerOfStudentDecision(request, { accepted = true } = {}) {
  const organizerId = idOf(request?.organizer);
  if (!organizerId || !request?._id) return { sent: 0 };

  try {
    return sendAccountPush(
      { role: "ORGANIZER", accountIds: [organizerId] },
      {
        notificationId: `talent-discovery-organizer-${idOf(request._id)}-${accepted ? "accepted" : "declined"}`,
        title: accepted ? "A student accepted your talent request" : "A student declined your talent request",
        body: accepted
          ? `Your ${clean(request.item, "talent")} opportunity was accepted. Open Talent Discovery to view the next step.`
          : `Your ${clean(request.item, "talent")} opportunity was declined by the student.`,
        href: "/organizer/talent-discovery",
        schoolId: null,
      }
    );
  } catch (error) {
    console.error("[talentDiscoveryNotifications] student decision alert failed:", error.message);
    return { sent: 0 };
  }
}
