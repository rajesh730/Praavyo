import mongoose from "mongoose";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import Recommendation from "@pravyo/db/models/Recommendation";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { schoolsOfStudent, teacherCanVerifyAt, tellStudent } from "@/lib/portfolio/portfolioVerification";

/** Teachers of the student's own schools write a few lines, only when asked. */
const PAGE = "/student/journey/recommendations";
const LIVE = ["ASKED", "WRITTEN", "SHOWN", "HIDDEN"];
const MAX_WAITING = 5;
const MIN_TEXT = 20;
const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ""));
const gone = () => new APIError("This is no longer open", 404, "NOT_FOUND");

// ---------------------------------------------------------------- the student

export async function ownRecommendations(studentId) {
  const rows = await Recommendation.find({ student: studentId, status: { $ne: "REMOVED" } })
    .populate("teacher", "name")
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean();
  return rows.map((row) => ({
    id: String(row._id),
    teacherId: String(row.teacher?._id || ""),
    name: row.teacherName || row.teacher?.name || "Teacher",
    about: [row.teacherRole, row.schoolName].filter(Boolean).join(", "),
    asked: row.about,
    text: row.text,
    status: row.status,
  }));
}

export async function askForRecommendation(student, body) {
  const teacherId = String(body?.teacherId || "");
  const schoolId = String(body?.schoolId || "");
  if (!isId(teacherId) || !isId(schoolId)) throw new APIError("Choose a teacher", 400, "VALIDATION_ERROR");
  if (!schoolsOfStudent(student).includes(schoolId) || !(await teacherCanVerifyAt(teacherId, schoolId))) {
    throw new APIError("You can ask only teachers of your own schools", 403, "FORBIDDEN");
  }
  const [already, waiting, teacher, school] = await Promise.all([
    Recommendation.exists({ student: student._id, teacher: teacherId, status: { $in: LIVE } }),
    Recommendation.countDocuments({ student: student._id, status: "ASKED" }),
    Teacher.findById(teacherId).select("name").lean(),
    User.findById(schoolId).select("schoolName name").lean(),
  ]);
  if (already) throw new APIError("You already asked this teacher", 409, "ALREADY_ASKED");
  if (waiting >= MAX_WAITING) throw new APIError("Wait for an answer before you ask more teachers", 409, "TOO_MANY");

  const row = await Recommendation.create({
    student: student._id,
    teacher: teacherId,
    school: schoolId,
    about: String(body.about || "").trim().slice(0, 300),
    teacherName: teacher?.name || "",
    schoolName: school?.schoolName || school?.name || "",
  });
  await notifyTeachers({
    teacherIds: [teacherId],
    school: schoolId,
    title: "A student asks for a recommendation",
    message: `${student.name} asked you to write a few lines about them.`,
    href: "/teacher/verifications",
    category: "ACHIEVEMENT",
    metadata: { recommendationId: String(row._id) },
  });
  return String(row._id);
}

const CHOICES = { SHOW: "SHOWN", HIDE: "HIDDEN", REMOVE: "REMOVED" };

/** Show it, keep it off the profile, or take it away. The words never change. */
export async function decideRecommendation(studentId, id, choice) {
  const status = CHOICES[String(choice || "").toUpperCase()];
  if (!status) throw new APIError("Choose what to do with it", 400, "VALIDATION_ERROR");
  if (!isId(id)) throw gone();
  const from = status === "REMOVED" ? [...LIVE, "DECLINED"] : ["WRITTEN", "SHOWN", "HIDDEN"];
  const saved = await Recommendation.updateOne({ _id: id, student: studentId, status: { $in: from } }, { $set: { status } });
  if (!saved.matchedCount) throw gone();
  return status;
}

// ---------------------------------------------------------------- the teacher

export async function recommendationsToWrite(teacherId) {
  const schools = await TeacherMembership.distinct("school", { teacher: teacherId, status: "ACTIVE" });
  if (!schools.length) return [];
  const rows = await Recommendation.find({ teacher: teacherId, status: "ASKED", school: { $in: schools } })
    .populate("student", "name grade")
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();
  return rows.filter((row) => row.student).map((row) => ({
    id: String(row._id),
    studentName: row.student.name,
    studentGrade: row.student.grade || "",
    schoolName: row.schoolName,
    about: row.about,
    askedAt: row.createdAt,
  }));
}

/** The teacher's answer: the words, or no. Only while they work at that school. */
export async function answerRecommendation(teacherId, id, body) {
  const row = isId(id) ? await Recommendation.findOne({ _id: id, teacher: teacherId, status: "ASKED" }).lean() : null;
  if (!row) throw gone();
  if (!(await teacherCanVerifyAt(teacherId, row.school))) {
    throw new APIError("You no longer work at the school this was asked through", 403, "FORBIDDEN");
  }
  const declined = body?.decline === true;
  const text = String(body?.text || "").trim();
  if (!declined && text.length < MIN_TEXT) throw new APIError("Write a sentence or two", 400, "VALIDATION_ERROR");
  if (text.length > 1000) throw new APIError("Write up to 1,000 letters", 400, "VALIDATION_ERROR");

  const [teacher, membership] = await Promise.all([
    Teacher.findById(teacherId).select("name").lean(),
    TeacherMembership.findOne({ teacher: teacherId, school: row.school, status: "ACTIVE" }).select("designation").lean(),
  ]);
  const name = teacher?.name || row.teacherName || "Your teacher";
  const saved = await Recommendation.updateOne(
    { _id: row._id, status: "ASKED" },
    { $set: declined ? { status: "DECLINED" } : { status: "WRITTEN", text, teacherName: name, teacherRole: membership?.designation || "", writtenAt: new Date() } }
  );
  if (!saved.matchedCount) throw gone();

  const student = await Student.findById(row.student).select("_id school").lean();
  await tellStudent(student, declined
    ? { title: "No recommendation this time", message: `${name} cannot write one now. You can ask another teacher.`, href: PAGE }
    : { title: `${name} wrote about you`, message: "Read it, and choose if it goes on your profile.", href: PAGE });
  return declined ? "DECLINED" : "WRITTEN";
}
