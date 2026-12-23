import Student from "@/models/Student";
import UserNotification from "@pravyo/db/models/UserNotification";
import { gradeListContains } from "@/lib/academics/schoolGrades";
import { isOpenToIndependents } from "@/lib/events/independentEntry";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { sendAccountPush } from "@pravyo/platform/webPush";
import { isBeforeToday } from "@pravyo/core/eventDates";

const BATCH = 500;

/**
 * An event students without a school can join is open: tell those in its
 * grades, in the bell and on the device. Students at a school hear from their
 * school instead. Safe to call again: each student is told once for each
 * event. Best-effort: never throws.
 */
export async function notifyIndependentsOfOpenEvent(event) {
  try {
    if (!isOpenToIndependents(event)) return { students: 0 };
    if (isBeforeToday(event.registrationDeadline || event.date)) return { students: 0 };
    const eventId = String(event._id);
    const title = `New event: ${event.title}`.slice(0, 180);
    const when = event.date ? ` It is on ${new Date(event.date).toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu" })}.` : "";

    const message = `You can join “${event.title}”.${when}`.slice(0, 1000);
    const href = `/student/events/${eventId}`;

    const students = await Student.find({ status: "INDEPENDENT", isDeleted: { $ne: true } }).select("_id grade").lean();
    const invited = students.filter((student) => !event.eligibleGrades?.length || gradeListContains(event.eligibleGrades, student.grade));
    let told = 0;
    for (let start = 0; start < invited.length; start += BATCH) {
      const keyed = invited.slice(start, start + BATCH).map((student) => ({ student, dedupeKey: `open-event:${eventId}:${student._id}` }));
      const known = new Set(await UserNotification.distinct("dedupeKey", { dedupeKey: { $in: keyed.map((row) => row.dedupeKey) } }));
      const fresh = keyed.filter((row) => !known.has(row.dedupeKey));
      if (!fresh.length) continue;
      const rows = await UserNotification.insertMany(
        fresh.map(({ student, dedupeKey }) => ({
          targetRole: "STUDENT",
          recipientStudent: student._id,
          school: null,
          category: "EVENT",
          type: "EVENT",
          priority: "INFO",
          title,
          message,
          href,
          entityId: eventId,
          dedupeKey,
          metadata: { eventId, action: "EVENT_OPEN" },
        }))
      );
      told += rows.length;
      publishRealtimeEvent("student-notifications", { kind: "event-open", eventId });
      // One alert for the whole batch: everyone gets the same words.
      await sendAccountPush(
        { role: "STUDENT", accountIds: fresh.map(({ student }) => String(student._id)) },
        { notificationId: `open-event-${eventId}`, title, body: message, href, schoolId: null }
      );
    }
    return { students: told };
  } catch (error) {
    console.error("[openEventNotifications] failed:", error.message);
    return { students: 0 };
  }
}
