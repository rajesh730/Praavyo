import mongoose from "mongoose";
import { actorFrom, recordActivity } from "@pravyo/db/platformTracking";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { loadStarStudents } from "@/lib/public/starStudents";
import Student from "@/models/Student";

const row = (label) => ({ id, studentId, name, grade, schoolName, title }) => ({ id: studentId, writingId: id, label, name, grade, schoolName, title });

/** Who stands in Star Students now, and who was hidden. */
export async function starStudentsForAdmin() {
  const [{ winner, newWriters, latest }, hidden] = await Promise.all([
    loadStarStudents(),
    Student.find({ hiddenFromStars: true, isDeleted: { $ne: true } }).select("name grade school").populate("school", "schoolName").sort({ name: 1 }).lean(),
  ]);
  return {
    shown: [...(winner ? [winner].map(row("Writer of the week")) : []), ...newWriters.map(row("New writer")), ...latest.map(row("Latest writer"))],
    hidden: hidden.map(({ _id, name, grade, school }) => ({ id: String(_id), name, grade: grade || "", schoolName: school?.schoolName || "" })),
  };
}

/** Takes any student, with or without a school, out of Star Students, or lets them back in. */
export async function setHiddenFromStars({ body, session, request }) {
  const { studentId, hidden } = body || {};
  if (!mongoose.isValidObjectId(studentId) || typeof hidden !== "boolean") throw new APIError("Student not found", 404, "NOT_FOUND");
  const student = await Student.findOneAndUpdate(
    { _id: studentId, isDeleted: { $ne: true } },
    hidden ? { $set: { hiddenFromStars: true } } : { $unset: { hiddenFromStars: 1 } },
    { new: true }
  ).select("name").lean();
  if (!student) throw new APIError("Student not found", 404, "NOT_FOUND");
  await recordActivity({
    action: hidden ? "STAR_HIDDEN" : "STAR_SHOWN",
    actor: actorFrom(session),
    target: { type: "Student", id: student._id, name: student.name },
    summary: hidden ? `Hid ${student.name} from Star Students` : `Let ${student.name} into Star Students again`,
    req: request,
  });
  return hidden ? `${student.name} is hidden from Star Students` : `${student.name} can be in Star Students again`;
}
