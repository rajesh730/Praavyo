import Student from "@/models/Student";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import { isActiveTeacherMember } from "@pravyo/db/teacherMemberships";
import { getEquivalentGradeValues, sortGrades } from "@/lib/academics/schoolGrades";

/**
 * Whose parents a member of staff may see and message (owner, 2026-12-23).
 *
 * The school sees every parent. A teacher sees only the parents of the grades
 * where the school made them CLASS teacher; teaching a subject there is not
 * enough. Every route that shows or messages parents asks here.
 */

/** The class teacher's grades; `null` for the school, which has no limit. */
export async function classGradesOf(session, school) {
  if (session.user.role !== "TEACHER") return null;
  if (!await isActiveTeacherMember(session.user.id, school)) return [];
  const rows = await TeacherTeachingAssignment.find({
    school,
    teacher: session.user.id,
    assignmentType: "CLASS_TEACHER",
  }).select("grade").lean();
  return sortGrades([...new Set(rows.map((row) => row.grade).filter(Boolean))]);
}

/** Is this student's grade inside `classGrades`? Always true with no limit. */
export const isInClass = (classGrades, grade) =>
  classGrades === null || classGrades.some((own) => getEquivalentGradeValues(own).includes(grade));

/** Ids of the students in those grades; `null` when there is no limit. */
export async function classStudentIds(classGrades, school) {
  if (classGrades === null) return null;
  if (!classGrades.length) return [];
  const students = await Student.find({
    school,
    isDeleted: { $ne: true },
    grade: { $in: classGrades.flatMap((grade) => getEquivalentGradeValues(grade)) },
  }).select("_id").lean();
  return students.map((student) => student._id);
}

/** May this session deal with this one student's parents? */
export async function mayReachStudent(session, school, studentId) {
  const classGrades = await classGradesOf(session, school);
  if (classGrades === null) return true;
  if (!classGrades.length) return false;
  const student = await Student.findOne({ _id: studentId, school, isDeleted: { $ne: true } }).select("grade").lean();
  return Boolean(student) && isInClass(classGrades, student.grade);
}
