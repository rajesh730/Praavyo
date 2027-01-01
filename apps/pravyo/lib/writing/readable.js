import mongoose from "mongoose";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { publicWriting } from "@/lib/public/publicWritings";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { isActiveTeacherMember } from "@pravyo/db/teacherMemberships";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";

const ON_SCHOOL_SCREENS = [
  { isMagazinePublished: true },
  { status: { $in: ["SUBMITTED", "APPROVED"] }, showOnSchoolWall: { $ne: false } },
];

/** What a student may read of others: their school's wall and magazine, or without a school what is public. */
export async function readableByStudent(student) {
  if (student.school) return { school: student.school, $or: ON_SCHOOL_SCREENS };
  const openIssues = await MagazineIssue.distinct("_id", { status: "PUBLISHED", showOnHome: true });
  return { $or: [await publicWriting(), { isMagazinePublished: true, magazineIssue: { $in: openIssues } }] };
}

/** The signed-in reader: a student, or a teacher in the school they are working in. */
export async function readerOf(session) {
  const { role, id, schoolId } = session.user;
  if (role === "TEACHER") {
    if (!schoolId || !(await isActiveTeacherMember(id, schoolId))) throw new APIError("You no longer have access to this school.", 403, "FORBIDDEN");
    return { role, id: String(id), school: String(schoolId), grade: "", name: session.user.name || "A teacher" };
  }
  const student = await Student.findOne(buildEventStudentLookupForSession(session)).select("name grade school").lean();
  if (!student) throw new APIError("Student profile not found.", 404, "NOT_FOUND");
  return { role: "STUDENT", id: String(student._id), school: student.school ? String(student.school) : "", grade: student.grade || "", name: student.name || "A student" };
}

/** One piece this reader may open, or their own. Anything else is "not found", so nothing is given away. */
export async function writingFor(reader, id) {
  const seen = reader.role === "TEACHER"
    ? [{ school: reader.school, $or: ON_SCHOOL_SCREENS }]
    : [await readableByStudent(reader), await publicWriting(), { authorStudent: reader.id }];
  const writing = mongoose.Types.ObjectId.isValid(id)
    ? await SchoolMagazineArticle.findOne({ _id: id, isDeleted: { $ne: true }, $or: seen })
        .select("title school authorStudent status isPublished isGlobalWallPublished isMagazinePublished showOnSchoolWall commentsOff").populate("authorStudent", "name").lean()
    : null;
  if (!writing) throw new APIError("This writing is not here any more.", 404, "NOT_FOUND");
  return writing;
}
