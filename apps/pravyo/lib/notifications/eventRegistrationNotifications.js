import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import ParticipationRequest from "@/models/ParticipationRequest";
import UserNotification from "@/models/UserNotification";
import { describeEventForFamilies } from "@/lib/events/eventCatalog";
import { ensureEventNotice } from "@/lib/events/eventNotices";
import { whenAndWhere } from "@/lib/events/eventWhen";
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
 * Tell each student and their guardians one thing about an event, in the bell
 * and on the device. Best-effort: a failed alert never undoes what was saved.
 * `studentIds` belong to `schoolId`; leave it empty for students without a school.
 */
async function tellStudents({ event, schoolId = null, studentIds = [], action, priority = "ACTION", student, parent, href, excludeParentId }) {
  const ids = [...new Set(studentIds.map(idOf).filter(Boolean))];
  const eventId = idOf(event);
  if (!eventId || !ids.length) return { students: 0 };
  try {
    const at = Date.now();
    const key = (studentId) => `${action.toLowerCase()}:${eventId}:${studentId}:${at}`;
    const metadata = { eventId, action };
    let rows = [];
    if (student) {
      rows = await UserNotification.create(
        ids.map((studentId) => ({
          targetRole: "STUDENT",
          recipientStudent: studentId,
          school: schoolId || null,
          category: "EVENT",
          type: "EVENT",
          priority,
          title: student.title.slice(0, 180),
          message: student.message.slice(0, 1000),
          href: href || `/student/events/${eventId}`,
          entityId: eventId,
          dedupeKey: key(studentId),
          metadata,
        }))
      );
      publishRealtimeEvent("student-notifications", { kind: action.toLowerCase(), eventId });
      await pushUserNotifications(rows);
    }
    if (parent && schoolId) {
      await Promise.all(
        ids.map((studentId) =>
          notifyGuardians({
            studentId,
            category: "EVENT",
            priority: "INFO",
            title: parent.title.slice(0, 180),
            message: parent.message.slice(0, 1000),
            href: `/parent/events?event=${eventId}`,
            entityId: eventId,
            dedupeKey: key(studentId),
            metadata,
            // Being told is not the same as being allowed to register.
            enforceCategoryPermission: false,
            ...(excludeParentId ? { excludeParentId } : {}),
          }).catch((error) => console.error("[eventNotifications] guardian delivery failed:", error.message))
        )
      );
    }
    return { students: ids.length };
  } catch (error) {
    console.error(`[eventNotifications] ${action} failed:`, error.message);
    return { students: 0 };
  }
}

const nameOf = (event) => event?.title || "Event";
const planOf = (record) => {
  const plan = whenAndWhere(record);
  return plan ? ` ${plan}.` : "";
};

/**
 * The school registered these students. Pass only students newly registered
 * now, so saving the same list again stays silent.
 */
export function notifyEventRegistration({ event, schoolId, studentIds = [] }) {
  if (!schoolId) return Promise.resolve({ students: 0 });
  return tellStudents({
    event, schoolId, studentIds, action: "EVENT_REGISTERED",
    student: { title: `You are in: ${nameOf(event)}`, message: `Your school registered you for “${nameOf(event)}”.${planOf(event)}` },
    parent: { title: `Registered: ${nameOf(event)}`, message: `The school registered your child for “${nameOf(event)}”.${planOf(event)}` },
  });
}

async function tellSchool({ event, schoolId, title, message, dedupeKey, href }) {
  try {
    const exists = await UserNotification.exists({ dedupeKey });
    if (exists) return;
    const rows = await UserNotification.create([{
      targetRole: "SCHOOL_ADMIN",
      school: schoolId,
      category: "EVENT",
      type: "EVENT",
      priority: "INFO",
      title: title.slice(0, 180),
      message: message.slice(0, 1000),
      href: href || `/school/events/${idOf(event)}/manage?tab=registrations`,
      entityId: idOf(event),
      dedupeKey,
      metadata: { eventId: idOf(event), action: "EVENT_LIST_CHANGED" },
    }]);
    await pushUserNotifications(rows);
  } catch (error) {
    console.error("[eventNotifications] school delivery failed:", error.message);
  }
}

/**
 * A student joined by themselves, or a parent entered them: tell everyone else
 * concerned. The school hears once a day for each event, not once a student.
 */
export async function notifyFamilyEntry({ event, student, schoolId, parent = null }) {
  const day = new Date().toISOString().slice(0, 10);
  const who = student.name || "A student";
  await Promise.all([
    tellStudents({
      event, schoolId, studentIds: [student._id], action: "EVENT_REGISTERED", excludeParentId: parent?._id,
      student: parent && { title: `You are in: ${nameOf(event)}`, message: `${parent.name || "Your parent"} registered you for “${nameOf(event)}”.${planOf(event)}` },
      parent: {
        title: `${who} is registered for ${nameOf(event)}`,
        message: `${parent ? `${parent.name || "Another parent"} registered ${who}.` : `${who} joined by themselves.`}${planOf(event)}`,
      },
    }),
    tellSchool({
      event, schoolId,
      title: `New name on the list: ${nameOf(event)}`,
      message: `${who} was added by ${parent ? "their parent" : "themselves"}. Open the list to see every name, or to take one off.`,
      dedupeKey: `event-list:${idOf(event)}:${schoolId}:${day}`,
    }),
  ]);
}

/** A parent took the child off: the school may already have planned with them. */
export async function notifyFamilyLeft({ event, student, schoolId, parent = null }) {
  const who = student.name || "A student";
  await Promise.all([
    tellStudents({
      event, schoolId, studentIds: [student._id], action: "EVENT_LEFT", excludeParentId: parent?._id, href: "/student/events",
      student: { title: `You are not in ${nameOf(event)} any more`, message: `${parent?.name || "Your parent"} took you off the list.` },
      parent: { title: `${who} is not in ${nameOf(event)} any more`, message: `${parent?.name || "Another parent"} took ${who} off the list.` },
    }),
    tellSchool({
      event, schoolId,
      title: `${who} left ${nameOf(event)}`,
      message: "Their parent took them off the list.",
      dedupeKey: `event-left:${idOf(event)}:${idOf(student)}:${Date.now()}`,
    }),
  ]);
}

/** The school took students off, or left an event it had joined. */
export function notifyEventRemoval({ event, schoolId, studentIds = [], schoolLeft = false }) {
  const why = schoolLeft ? "Your school is not taking part in this event any more." : "Your school took you off the list. Ask your teacher if you think this is a mistake.";
  return tellStudents({
    event, schoolId, studentIds, action: "EVENT_REMOVED", href: "/student/events",
    student: { title: `You are not in ${nameOf(event)} any more`, message: why },
    parent: {
      title: `Your child is not in ${nameOf(event)} any more`,
      message: schoolLeft ? "The school is not taking part in this event any more." : "The school took your child off the list. Ask the school if you think this is a mistake.",
    },
  });
}

/** One message for students of many schools (and of none): [{ student, school }]. */
async function tellEntries(entries, build) {
  const bySchool = new Map();
  entries.forEach((entry) => {
    const key = idOf(entry.school);
    bySchool.set(key, [...(bySchool.get(key) || []), entry.student]);
  });
  await Promise.all([...bySchool].map(([schoolId, studentIds]) => tellStudents({ ...build, schoolId: schoolId || null, studentIds })));
}

export function notifyNextRound({ event, round, entries = [] }) {
  const message = `“${round.title}” of ${nameOf(event)}.${planOf(round)}`;
  return tellEntries(entries, {
    event, action: "EVENT_NEXT_ROUND",
    student: { title: `You are in the next round: ${nameOf(event)}`, message: `Well done. You are in ${message}` },
    parent: { title: `Next round: ${nameOf(event)}`, message: `Your child is in ${message}` },
  });
}

/** Marked as selected by mistake, after the student was already told. */
export function notifyRoundCorrection({ event, round, entries = [] }) {
  return tellEntries(entries, {
    event, action: "EVENT_ROUND_CORRECTED",
    student: { title: `Correction: ${nameOf(event)}`, message: `The result of “${round.title}” was corrected. You are not in the next round.` },
    parent: { title: `Correction: ${nameOf(event)}`, message: `The result of “${round.title}” was corrected. Your child is not in the next round.` },
  });
}

export function notifyRoundPlan({ event, round, entries = [] }) {
  const said = { title: `${round.title}: ${nameOf(event)}`, message: `When and where:${planOf(round)}` };
  return tellEntries(entries, { event, action: "EVENT_ROUND_PLAN", priority: "URGENT", student: said, parent: said });
}

/**
 * The date, time or place changed. Everyone on the list hears it, and so does
 * each school that joined another host's event. The first announcement is
 * corrected quietly, so nobody reads the old date there.
 */
export async function notifyEventMoved({ event, actorId }) {
  try {
    const entries = await ParticipationRequest.find({ event: event._id, status: { $in: ["APPROVED", "ENROLLED"] } }).select("student school").lean();
    const platform = event.eventScope === "PLATFORM";
    const schoolIds = platform
      ? (await EventSchoolInvitation.find({ event: event._id, status: "APPROVED" }).distinct("school")).map(String)
      : [idOf(event.school)].filter(Boolean);
    const title = `Changed: ${nameOf(event)}`;
    const said = { title, message: `The new plan:${planOf(event)}` };
    await Promise.all([
      tellEntries(entries, { event, action: "EVENT_MOVED", priority: "URGENT", student: said, parent: said }),
      ...schoolIds.map(async (schoolId) => {
        await ensureEventNotice({
          event, schoolId, authorId: actorId, title: `Event: ${nameOf(event)}`, content: describeEventForFamilies(event),
        });
        if (platform) {
          await tellSchool({ event, schoolId, ...said, dedupeKey: `event-moved:${idOf(event)}:${schoolId}:${Date.now()}` });
        }
      }),
    ]);
  } catch (error) {
    console.error("[eventNotifications] change failed:", error.message);
  }
}
