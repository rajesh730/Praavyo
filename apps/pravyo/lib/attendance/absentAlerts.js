import AbsenceNote from "@/models/AbsenceNote";
import UserNotification from "@/models/UserNotification";
import { tellParents } from "@/lib/notifications/tellParents";
import { nepalDay } from "@/lib/shared/nepalTime";
import { firstName } from "@/lib/students/profileVisibility";

/**
 * Parents hear when their child is marked absent today (owner, 2027-01-02).
 * Only what this save changed, so saving again rings nobody. A parent who
 * already said the child stays home is not told again. When the mark was a
 * mistake, whoever got the alert also hears that the child is at school.
 * A forgotten day filled in later rings nobody.
 */
export async function tellAbsences({ school, day, before = [], entries, revision }) {
  if (day !== nepalDay()) return;
  const was = new Map(before.map((row) => [String(row.student), row.status]));
  const absent = entries.filter((row) => row.status === "ABSENT" && was.get(String(row.student)) !== "ABSENT");
  const back = entries.filter((row) => row.status === "PRESENT" && was.get(String(row.student)) === "ABSENT");
  const [known, told] = await Promise.all([
    absent.length ? AbsenceNote.find({ school, student: { $in: absent.map((row) => row.student) }, status: { $in: ["TEACHER", "ACCEPTED"] }, noParent: { $ne: true }, from: { $lte: day }, to: { $gte: day } }).distinct("student") : [],
    back.length ? UserNotification.find({ targetRole: "PARENT", recipientStudent: { $in: back.map((row) => row.student) }, "metadata.absentDay": day }).distinct("recipientStudent") : [],
  ]);
  const has = (list, row) => list.some((id) => String(id) === String(row.student));
  const tell = (row, words, priority) => tellParents({
    studentId: row.student, permission: "canViewPortfolio", type: "ATTENDANCE", priority,
    title: `absence.${words}Title`, body: `absence.${words}Body`, params: { name: firstName(row) },
    actionUrl: "/parent/attendance", metadata: { absentDay: day }, dedupeKey: `${words}:${row.student}:${day}:${revision}`,
  });
  await Promise.all([
    ...absent.filter((row) => !has(known, row)).map((row) => tell(row, "today", "ACTION")),
    ...back.filter((row) => has(told, row)).map((row) => tell(row, "back", "POSITIVE")),
  ]);
}
