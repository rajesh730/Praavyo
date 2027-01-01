import mongoose from "mongoose";
import AbsenceNote from "@/models/AbsenceNote";
import DailyAttendance from "@/models/DailyAttendance";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import "@/models/Teacher";
import { getEquivalentGradeValues } from "@/lib/academics/schoolGrades";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { notifySchoolAbsence } from "@/lib/notifications/absenceNotifications";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { parentsWho, tellParents } from "@/lib/notifications/tellParents";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";
import { nepalDay } from "@/lib/shared/nepalTime";
import { firstName } from "@/lib/students/profileVisibility";
import { classGradesOf } from "@/lib/teachers/classParents";
import { hidePhones } from "@/lib/writing/hidePhones";
import { cleanAbsence, daysFrom, isDay, LIVE_NOTES, withLeave } from "./absenceWords";

const STUDENT_PAGE = "/student/attendance";
const TEACHER_PAGE = "/teacher/attendance";
const fail = (message, status = 400, code = "VALIDATION_ERROR") => { throw new APIError(message, status, code); };
const changed = () => fail("This note has changed. Open the page again.", 409, "CHANGED");

const shape = (row) => ({
  id: String(row._id),
  name: row.name,
  grade: row.grade,
  from: row.from,
  to: row.to,
  days: daysFrom(row.from, row.to),
  reason: row.reason,
  note: row.note,
  sentBy: row.sentBy,
  noParent: row.noParent,
  status: row.status,
  answer: row.answer,
  answeredBy: row.answeredBy || (row.teacherAt ? "TEACHER" : ""),
  sentAt: row.createdAt,
});

export async function classTeachersOf(school, grade) {
  const rows = await TeacherTeachingAssignment.find({ school, assignmentType: "CLASS_TEACHER", grade: { $in: getEquivalentGradeValues(grade) } })
    .select("teacher").populate("teacher", "name").lean();
  return [...new Map(rows.filter((row) => row.teacher).map((row) => [String(row.teacher._id), { id: String(row.teacher._id), name: row.teacher.name || "" }])).values()];
}

/** The class teacher hears of it. With no class teacher, the school does. Both can answer. */
async function tellWhoAnswers(note, teachers) {
  publishWorkIndicatorsUpdate("absence-note", { schoolId: String(note.school) });
  if (!teachers.length) return notifySchoolAbsence(note);
  return notifyTeachers({
    teacherIds: teachers.map((teacher) => teacher.id),
    school: note.school,
    title: `${note.name} will be absent`,
    message: note.noParent ? "No parent on Praavyo could say yes. Call home before you accept." : "The parent said yes. Accept the note in Attendance.",
    href: TEACHER_PAGE,
  });
}

/** One student's days and notes. `from` and `to` are the month on the screen. */
export async function studentAttendance(student, from, to) {
  if (!isDay(from) || !isDay(to) || to < from || daysFrom(from, to) > 35) fail("Choose a month");
  if (!student.school) fail("Attendance opens when a school connects you.", 403, "NO_SCHOOL");
  const [registers, notes, teachers] = await Promise.all([
    DailyAttendance.find({ school: student.school, day: { $gte: from, $lte: to }, "entries.student": student._id })
      .select({ day: 1, entries: { $elemMatch: { student: student._id } } }).lean(),
    AbsenceNote.find({ student: student._id, school: student.school, status: { $ne: "TAKEN_BACK" } }).sort({ from: -1, _id: -1 }).limit(30).lean(),
    classTeachersOf(student.school, student.grade),
  ]);
  return {
    today: nepalDay(),
    days: withLeave(Object.fromEntries(registers.filter((row) => row.entries?.[0]).map((row) => [row.day, row.entries[0].status])), notes, from, to),
    notes: notes.map(shape),
    // Two class teachers: no one name is right.
    teacher: teachers.length === 1 ? teachers[0].name : "",
    hasTeacher: teachers.length > 0,
  };
}

/** The student or a parent sends a note. `parentId`: sent by that parent, so it needs no other yes at home. */
export async function sendAbsence({ student, body, parentId = null }) {
  const { value, error } = cleanAbsence(body, nepalDay());
  if (error) fail(error);
  if (!student.school || student.status !== "ACTIVE") fail("Only a student at a school can send this.", 403, "NO_SCHOOL");
  const teachers = await classTeachersOf(student.school, student.grade);
  const same = await AbsenceNote.exists({ student: student._id, status: { $in: LIVE_NOTES }, from: { $lte: value.to }, to: { $gte: value.from } });
  if (same) fail("There is already a note for these days.", 409, "ALREADY_SENT");

  const ask = !parentId && (await parentsWho(student._id, "canGiveConsent")).length > 0;
  const note = await AbsenceNote.create({
    ...value,
    note: hidePhones(value.note),
    student: student._id,
    school: student.school,
    grade: student.grade,
    name: student.name,
    sentBy: parentId ? "PARENT" : "STUDENT",
    noParent: !parentId && !ask,
    status: ask ? "PARENT" : "TEACHER",
    ...(parentId && { parent: parentId, parentAt: new Date() }),
  });
  if (ask) {
    await tellParents({
      studentId: student._id, permission: "canGiveConsent", type: "CONSENT", priority: "ACTION",
      title: "permit.absenceTitle", body: "permit.absenceBody", params: { name: firstName(student) },
      actionUrl: "/parent", entityId: String(note._id), dedupeKey: `absence:${note._id}`,
    });
  } else {
    await tellWhoAnswers(note, teachers);
  }
  return shape(note);
}

export async function takeBackAbsence({ student, id }) {
  if (!mongoose.isValidObjectId(id)) changed();
  const row = await AbsenceNote.findOneAndUpdate({ _id: id, student: student._id, sentBy: "STUDENT", status: { $in: ["PARENT", "TEACHER"] } }, { $set: { status: "TAKEN_BACK" } });
  if (!row) changed();
}

export async function parentAnswersAbsence({ student, parentId, id, yes }) {
  if (!mongoose.isValidObjectId(id)) changed();
  const note = await AbsenceNote.findOneAndUpdate(
    { _id: id, student: student._id, status: "PARENT" },
    { $set: { status: yes ? "TEACHER" : "PARENT_NO", parent: parentId, parentAt: new Date() } },
    { new: true }
  ).lean();
  if (!note) changed();
  if (yes) await tellWhoAnswers(note, await classTeachersOf(note.school, note.grade));
  else await tellStudent(student, { title: "Your parent said no to your absence note", message: "Talk to your parent at home.", href: STUDENT_PAGE });
}

export const waitingForParent = async (studentId) => (await AbsenceNote.find({ student: studentId, status: "PARENT" }).sort({ from: 1 }).limit(20).lean()).map(shape);

/** Notes a class teacher still has to accept, in every class that is theirs. */
export async function notesForTeacher(session) {
  const school = session.user.schoolId;
  const grades = school ? await classGradesOf(session, school) : [];
  if (!grades?.length) return [];
  const rows = await AbsenceNote.find({ school, status: "TEACHER", grade: { $in: grades.flatMap((grade) => getEquivalentGradeValues(grade)) } }).sort({ from: 1 }).limit(100).lean();
  return rows.map(shape);
}

/** Every note of the school: those still waiting, and the last answers. */
export async function notesForSchool(school) {
  const [waiting, answered] = await Promise.all([
    AbsenceNote.find({ school, status: "TEACHER" }).sort({ from: 1 }).limit(200).lean(),
    AbsenceNote.find({ school, status: { $in: ["ACCEPTED", "TEACHER_NO"] } }).sort({ teacherAt: -1 }).limit(50).populate("teacher", "name").lean(),
  ]);
  return { notes: waiting.map(shape), answered: answered.map((row) => ({ ...shape(row), teacher: row.teacher?.name || "" })) };
}

export async function teacherAnswersAbsence({ session, ...reply }) {
  const school = session.user.schoolId;
  const grades = school ? await classGradesOf(session, school) : [];
  if (!grades?.length) changed();
  await answerAbsence({
    ...reply, school, teacher: session.user.id,
    within: { grade: { $in: grades.flatMap((grade) => getEquivalentGradeValues(grade)) } },
  });
}

export const schoolAnswersAbsence = ({ school, ...reply }) => answerAbsence({ ...reply, school });

/**
 * The class teacher or the school answers, whoever is first. Accepted: every
 * day of it that is already in the register changes from Absent to Leave.
 */
async function answerAbsence({ school, teacher = null, within = {}, id, yes, answer = "" }) {
  if (!mongoose.isValidObjectId(id)) changed();
  const why = hidePhones(String(answer || "").trim().slice(0, 200));
  if (!yes && why.length < 3) fail("Write why in a few words");
  const note = await AbsenceNote.findOneAndUpdate(
    { _id: id, school, status: "TEACHER", ...within },
    { $set: { status: yes ? "ACCEPTED" : "TEACHER_NO", teacher, answeredBy: teacher ? "TEACHER" : "SCHOOL", teacherAt: new Date(), answer: yes ? "" : why } },
    { new: true }
  ).lean();
  if (!note) changed();
  if (yes) {
    await DailyAttendance.updateMany(
      { school, day: { $gte: note.from, $lte: note.to }, entries: { $elemMatch: { student: note.student, status: "ABSENT" } } },
      { $set: { "entries.$.status": "LEAVE" }, $inc: { revision: 1 } }
    );
  }
  publishWorkIndicatorsUpdate("absence-note", { schoolId: String(school) });
  await tellStudent({ _id: note.student, school }, yes
    ? { title: "Your absence note was accepted", message: "Those days show Leave, not Absent.", href: STUDENT_PAGE }
    : { title: "Your absence note was not accepted", message: why, href: STUDENT_PAGE });
  await tellParents({
    studentId: note.student, permission: "canGiveConsent", type: "ATTENDANCE", priority: yes ? "POSITIVE" : "INFO",
    title: yes ? "absence.acceptedTitle" : "absence.refusedTitle", body: yes ? "absence.acceptedBody" : "absence.refusedBody",
    params: { name: firstName(note), reason: why }, actionUrl: "/parent/attendance", entityId: String(note._id), dedupeKey: `absence-answer:${note._id}`,
  });
}

/** Who has an accepted note for this day. */
export async function onLeave(school, day) {
  const rows = await AbsenceNote.find({ school, status: "ACCEPTED", from: { $lte: day }, to: { $gte: day } }).select("student").lean();
  return new Set(rows.map((row) => String(row.student)));
}

