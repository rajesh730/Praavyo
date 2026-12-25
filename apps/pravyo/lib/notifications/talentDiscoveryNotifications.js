import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { notifyOrganizer } from "@/lib/notifications/organizerInbox";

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
      href: "/student/journey/talent",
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
export function notifyTalentOrganizerOfSchoolDecision(request, { approved = true } = {}) {
  const talent = clean(request?.item, "a student talent");
  return notifyOrganizer({
    organizerId: request?.organizer,
    category: "INQUIRY",
    title: approved ? "School approved your talent request" : "School declined your talent request",
    message: approved
      ? `Your request for ${talent} was forwarded for student review.`
      : `Your request for ${talent} was not forwarded by the school.`,
    href: "/organizer/talent-discovery?tab=invitations",
    entityId: request?._id,
  });
}

/**
 * The student decided. The organisation can now see the name and the school's
 * phone; the school is told to expect the call.
 */
export async function notifyTalentOrganizerOfStudentDecision(request, { accepted = true, organizerName = "The organisation", studentName = "Your student" } = {}) {
  const talent = clean(request?.item, "talent");
  const told = await notifyOrganizer({
    organizerId: request?.organizer,
    category: "INQUIRY",
    title: accepted ? "A student accepted your talent request" : "A student declined your talent request",
    message: accepted
      ? `Your ${talent} opportunity was accepted. Open it to see the student and the school to call.`
      : `Your ${talent} opportunity was declined by the student.`,
    href: "/organizer/talent-discovery?tab=invitations",
    entityId: request?._id,
    metadata: { action: accepted ? "STUDENT_ACCEPTED" : "STUDENT_DECLINED" },
  });
  const schoolId = idOf(request?.school);
  if (accepted && schoolId) {
    try {
      const row = await UserNotification.create({
        targetRole: "SCHOOL_ADMIN",
        recipientUser: schoolId,
        school: schoolId,
        category: "INQUIRY",
        type: "INQUIRY",
        title: `${clean(studentName)} said yes to ${clean(organizerName)}`.slice(0, 180),
        message: `They may call your school about “${clean(request.opportunityTitle, "the opportunity")}”.`,
        href: "/school/dashboard?tab=talent-discovery",
        entityId: idOf(request._id),
        dedupeKey: `talent-discovery-accepted-${idOf(request._id)}`,
        metadata: { requestId: idOf(request._id), action: "STUDENT_ACCEPTED" },
      });
      await pushUserNotifications([row]);
    } catch (error) {
      console.error("[talentDiscoveryNotifications] school alert failed:", error.message);
    }
  }
  return told;
}
