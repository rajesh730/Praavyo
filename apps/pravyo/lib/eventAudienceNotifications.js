import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import Student from "@/models/Student";
import ParentStudentLink from "@/models/ParentStudentLink";
import UserNotification from "@/models/UserNotification";
import { createParentNotificationsForTargets } from "@/lib/parentNotifications";
import { pushUserNotifications } from "@/lib/devicePush";

const idOf = (value) => String(value?._id || value || "");

function eventMessage(event) {
  const date = event?.date ? ` Event date: ${new Date(event.date).toLocaleDateString("en-GB")}.` : "";
  return `${event?.ownerName || "An approved organisation"} published “${event?.title || "a new event"}”. Schools can review the invitation and decide whether to participate.${date}`;
}

/**
 * Notify the student/parent audience after an organisation event has been
 * published. School admins already receive the invitation push from
 * syncEventSchoolInvitations; this fan-out adds durable student bells and
 * parent inbox rows without exposing student identities to the organiser.
 */
export async function notifyOrganizerEventAudience(event) {
  try {
    if (!event?._id || event.ownerType !== "ORGANIZER" || event.status !== "APPROVED") {
      return { students: 0, parents: 0 };
    }

    const schoolIds = await EventSchoolInvitation.find({
      event: event._id,
      status: { $ne: "WITHDRAWN" },
    }).distinct("school");
    if (!schoolIds.length) return { students: 0, parents: 0 };

    const students = await Student.find({
      school: { $in: schoolIds },
      status: "ACTIVE",
      isDeleted: { $ne: true },
      ...(Array.isArray(event.eligibleGrades) && event.eligibleGrades.length
        ? { grade: { $in: event.eligibleGrades } }
        : {}),
    }).select("_id school").lean();

    const entityId = idOf(event._id);
    const title = "New event opportunity: " + (event.title || "Event");
    const message = eventMessage(event);
    const documents = students.map((student) => ({
      targetRole: "STUDENT",
      recipientStudent: student._id,
      school: student.school,
      category: "EVENT",
      type: "EVENT",
      priority: "INFO",
      title,
      message,
      href: "/student/events",
      entityId,
      dedupeKey: "organizer-event-" + entityId + "-student-" + idOf(student._id),
      metadata: { eventId: entityId, action: "ORGANIZER_EVENT_PUBLISHED" },
    }));

    let createdRows = [];
    if (documents.length) {
      const result = await UserNotification.bulkWrite(
        documents.map((document) => ({
          updateOne: {
            filter: { dedupeKey: document.dedupeKey },
            update: { $setOnInsert: document },
            upsert: true,
          },
        })),
        { ordered: false }
      );
      const insertedIds = Object.values(result?.upsertedIds || {});
      if (insertedIds.length) {
        createdRows = await UserNotification.find({ _id: { $in: insertedIds } }).lean();
      }
    }
    await pushUserNotifications(createdRows);

    const links = await ParentStudentLink.find({
      student: { $in: students.map((student) => student._id) },
      status: "ACTIVE",
    }).select("parent student").lean();
    const parentResult = await createParentNotificationsForTargets({
      targets: links.map((link) => ({ parentId: link.parent, studentId: link.student })),
      type: "GENERAL",
      priority: "INFO",
      title,
      body: message,
      actionUrl: "/parent/notifications",
      entityId,
      dedupeKey: "organizer-event-" + entityId,
      enforceCategoryPermission: false,
    });

    return { students: documents.length, parents: parentResult.sent || 0 };
  } catch (error) {
    console.error("[eventAudienceNotifications] audience notification failed:", error.message);
    return { students: 0, parents: 0 };
  }
}
