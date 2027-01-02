import DailyAttendance from "@/models/DailyAttendance";
import Student from "@/models/Student";
import { classGradesOf } from "@/lib/teachers/classParents";
import { getEquivalentGradeValues, normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { onLeave } from "./absenceNotes";
import { tellAbsences } from "./absentAlerts";
import { addDays, FILL_BACK } from "./absenceWords";
import { nepalDay } from "@/lib/shared/nepalTime";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { APIError } from "@/lib/infrastructure/apiResponse";

const fail = (message, status = 400) => { throw new APIError(message, status, status === 403 ? "FORBIDDEN" : status === 409 ? "CONFLICT" : "VALIDATION_ERROR"); };

async function scope(session, grade, day) {
  const school = session.user.schoolId;
  if (!school) fail("Choose a school first", 403);
  const grades = await classGradesOf(session, school);
  if (!grades.includes(grade)) fail("You cannot access this class", 403);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day || day > nepalDay()) fail("Choose a valid date up to today");
  const canonicalGrade = normalizeGradeValue(grade);
  return { _id: `${school}:${canonicalGrade}:${day}`, school, grade: canonicalGrade, day };
}

const activeStudents = (key) => Student.find({ school: key.school, status: "ACTIVE", isDeleted: { $ne: true }, grade: { $in: getEquivalentGradeValues(key.grade) } })
  .select("name rollNumber section").sort({ section: 1, rollNumber: 1, name: 1 }).lean();

/**
 * Who is on the register of this day. A saved day keeps its own list, so a
 * student who left later stays on it. Today's list also takes in a student who
 * joined after the register was saved. A forgotten day starts with the class of now.
 */
async function rosterOf(key, record) {
  const saved = (record?.entries || []).map((row) => ({ student: String(row.student), name: row.name, rollNumber: row.rollNumber || "", section: row.section || "", status: row.status }));
  if (record && key.day !== nepalDay()) return saved;
  const known = new Set(saved.map((row) => row.student));
  const [students, leave] = await Promise.all([activeStudents(key), onLeave(key.school, key.day)]);
  const joined = students.filter((row) => !known.has(String(row._id)));
  return [...saved, ...joined.map((row) => ({ student: String(row._id), name: row.name, rollNumber: row.rollNumber || "", section: row.section || "", status: leave.has(String(row._id)) ? "LEAVE" : "PRESENT" }))];
}

/** Today, or a forgotten day of the last week (owner, 2027-01-01). */
const canStart = (day) => day >= addDays(nepalDay(), -FILL_BACK);

export async function loadAttendance(session, grade, day) {
  const key = await scope(session, grade, day);
  const record = await DailyAttendance.findOne(key).lean();
  if (!record && !canStart(day)) return { revision: null, entries: [] };
  return { revision: record?.revision ?? null, entries: await rosterOf(key, record) };
}

export async function saveAttendance(session, input) {
  if (!input || typeof input !== "object") fail("Invalid attendance");
  const key = await scope(session, input.grade, input.day);
  if (!Array.isArray(input.entries) || !input.entries.length || input.entries.length > 2000) fail("Attendance needs a class roster");
  const statuses = new Map();
  for (const row of input.entries) {
    if (!row || !/^[a-f\d]{24}$/i.test(row.student || "") || !["PRESENT", "ABSENT", "LEAVE"].includes(row.status) || statuses.has(row.student)) fail("Invalid attendance entries");
    statuses.set(row.student, row.status);
  }
  const current = await DailyAttendance.findOne(key).lean();
  if ((current?.revision ?? null) !== input.revision) fail("Attendance changed. Reload before saving again.", 409);
  if (!current && !canStart(key.day)) fail(`Attendance can be filled in for the last ${FILL_BACK} days only`, 409);
  const roster = await rosterOf(key, current);
  if (roster.length !== statuses.size || roster.some((row) => !statuses.has(row.student))) fail("The class list changed. Reload before saving.", 409);
  const entries = roster.map((row) => ({ ...row, status: statuses.get(row.student) }));
  const tell = (revision) => runAfterResponse(() => tellAbsences({ ...key, before: current?.entries, entries, revision }));
  if (!current) {
    try { await DailyAttendance.create({ ...key, entries, updatedBy: session.user.id, revision: 0 }); }
    catch (err) { if (err.code === 11000) fail("Attendance changed. Reload before saving again.", 409); throw err; }
    tell(0);
    return 0;
  }
  const updated = await DailyAttendance.updateOne({ ...key, revision: current.revision }, { $set: { entries, updatedBy: session.user.id }, $inc: { revision: 1 } });
  if (!updated.modifiedCount) fail("Attendance changed. Reload before saving again.", 409);
  tell(current.revision + 1);
  return current.revision + 1;
}
