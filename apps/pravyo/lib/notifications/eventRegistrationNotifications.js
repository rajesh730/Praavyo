import ParticipationRequest from "@/models/ParticipationRequest";
import UserNotification from "@/models/UserNotification";
import { notifyGuardians } from "@/lib/notifications/parentNotifications";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";

const idOf = (value) => String(value?._id || value || "");

/** The students this school already has in the event (requests still waiting do not count). */
export async function registeredStudentIds(eventId, schoolId) {
  const ids = await ParticipationRequest.find({ event: eventId, school: schoolId, status: { $in: ["APPROVED", "ENROLLED"] } }).distinct("student");
  return ids.map(idOf);
}

export async function newlyRegisteredStudents(eventId, schoolId, before = []) {
  const known = new Set(before);
  return (await registeredStudentIds(eventId, schoolId)).filter((id) => !known.has(id));
}

/**
 * The school registered these students for an event: tell each of them and
 * their guardians, in the bell and on the device. Pass only students newly
 * registered now, so saving the same list again stays silent. Best-effort.
 */
export async function notifyEventRegistration({ event, schoolId, studentIds = [] }) {
  const ids = [...new Set(studentIds.map(idOf).filter(Boolean))];
  const eventId = idOf(event);
  if (!eventId || !schoolId || !ids.length) return { students: 0 };
  try {
    const at = Date.now();
    const title = `You are in: ${event.title || "Event"}`.slice(0, 180);
    const when = event.date ? ` It is on ${new Date(event.date).toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu" })}.` : "";
    const key = (studentId) => `event-registration:${eventId}:${studentId}:${at}`;
    const rows = await UserNotification.create(
      ids.map((studentId) => ({
        targetRole: "STUDENT",
        recipientStudent: studentId,
        school: schoolId,
        category: "EVENT",
        type: "EVENT",
        priority: "ACTION",
        title,
        message: `Your school registered you for “${event.title}”.${when}`.slice(0, 1000),
        href: `/student/events/${eventId}`,
        entityId: eventId,
        dedupeKey: key(studentId),
        metadata: { eventId, action: "EVENT_REGISTERED" },
      }))
    );
    publishRealtimeEvent("student-notifications", { kind: "event-registered", eventId });
    await pushUserNotifications(rows);
    await Promise.all(
      ids.map((studentId) =>
        notifyGuardians({
          studentId,
          category: "EVENT",
          priority: "INFO",
          title: `Registered: ${event.title || "Event"}`,
          message: `The school registered your child for “${event.title}”.${when}`,
          href: "/parent/events",
          entityId: eventId,
          dedupeKey: key(studentId),
          metadata: { eventId, action: "EVENT_REGISTERED" },
          // Being told is not the same as being allowed to register.
          enforceCategoryPermission: false,
        }).catch((error) => console.error("[eventRegistrationNotifications] guardian delivery failed:", error.message))
      )
    );
    return { students: rows.length };
  } catch (error) {
    console.error("[eventRegistrationNotifications] failed:", error.message);
    return { students: 0 };
  }
}
