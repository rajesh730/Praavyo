import UserNotification from "@/models/UserNotification";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { pushUserNotifications } from "@/lib/notifications/devicePush";

/** An absence note in a grade without a class teacher: the school's bell and devices. Never throws. */
export async function notifySchoolAbsence(note) {
  try {
    const row = await UserNotification.create({
      targetRole: "SCHOOL_ADMIN",
      recipientUser: note.school,
      school: note.school,
      title: `${note.name} will be absent`,
      message: note.noParent ? "No parent on Praavyo could say yes. Call home before you accept." : "The parent said yes. Accept the note in Absence notes.",
      href: "/school/dashboard?tab=absence-notes",
      metadata: { absenceNoteId: String(note._id) },
    });
    await pushUserNotifications([row]);
    publishRealtimeEvent("school-notifications", { kind: "absence-note" });
  } catch (error) {
    console.error("[absence] school notification failed:", error.message);
  }
}
