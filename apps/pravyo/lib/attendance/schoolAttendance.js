import DailyAttendance from "@/models/DailyAttendance";
import Student from "@/models/Student";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import UserNotification from "@/models/UserNotification";
import "@/models/Teacher";
import { loadSchoolGrades } from "@/lib/academics/schoolGradeConfig";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { nepalDay } from "@/lib/shared/nepalTime";
import { addDays, daysFrom, FILL_BACK, isDay, isSaturday } from "./absenceWords";

/** What the school sees of the registers its class teachers save. It only reads them. */
const LOOK_BACK = 21;
const fail = (message, status = 400) => { throw new APIError(message, status, status === 409 ? "CONFLICT" : "VALIDATION_ERROR"); };
const countOf = (entries, status) => entries.filter((row) => row.status === status).length;
const byRoll = (a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber), "en", { numeric: true }) || a.name.localeCompare(b.name);

/** Every class with students on the roll, in the school's order, with its class teachers. */
async function classesOf(school) {
  const [grades, students, teaching] = await Promise.all([
    loadSchoolGrades(school),
    Student.find({ school, status: "ACTIVE", isDeleted: { $ne: true } }).select("grade").lean(),
    TeacherTeachingAssignment.find({ school, assignmentType: "CLASS_TEACHER" }).select("grade teacher").populate("teacher", "name").lean(),
  ]);
  return grades.map((grade) => {
    const key = normalizeGradeValue(grade);
    const mine = (rows) => rows.filter((row) => normalizeGradeValue(row.grade) === key);
    const teachers = new Map(mine(teaching).filter((row) => row.teacher).map((row) => [String(row.teacher._id), row.teacher.name || ""]));
    return { grade, key, students: mine(students).length, teachers: [...teachers].map(([id, name]) => ({ id, name })) };
  });
}

const remindedOn = (school, day) => UserNotification.find({ targetRole: "TEACHER", school, "metadata.attendanceReminder.day": day, "metadata.attendanceReminder.sent": nepalDay() }).distinct("metadata.attendanceReminder.grade");
const canRemind = (day) => day >= addDays(nepalDay(), -FILL_BACK) && !isSaturday(day);

/** One day: each class, saved or not, and who is absent. */
export async function schoolDay(school, day) {
  if (!isDay(day) || day > nepalDay()) fail("Choose a day up to today");
  const [classes, registers, reminded] = await Promise.all([
    classesOf(school),
    DailyAttendance.find({ school, day }).select("grade entries").lean(),
    remindedOn(school, day),
  ]);
  const saved = new Map(registers.map((row) => [row.grade, row.entries]));
  // A class of that day that the school has since removed still counts.
  const rest = registers.filter((row) => !classes.some((one) => one.key === row.grade)).map((row) => ({ grade: row.grade, key: row.grade, students: 0, teachers: [] }));

  const missing = registers.filter((row) => countOf(row.entries, "ABSENT")).map((row) => row.grade);
  const earlier = missing.length
    ? await DailyAttendance.find({ school, grade: { $in: missing }, day: { $gte: addDays(day, -LOOK_BACK), $lt: day } }).select("grade day entries.student entries.status").sort({ day: -1 }).lean()
    : [];
  /** School days in a row, this one included. */
  const inARow = (key, student) => {
    let days = 1;
    for (const register of earlier.filter((row) => row.grade === key)) {
      if (register.entries.find((row) => String(row.student) === String(student))?.status !== "ABSENT") break;
      days += 1;
    }
    return days;
  };

  const shown = [...classes, ...rest].filter((one) => one.students || saved.has(one.key));
  return {
    day,
    saturday: isSaturday(day),
    classes: shown.map(({ grade, key, students, teachers }) => {
      const entries = saved.get(key);
      return {
        grade, students, teachers: teachers.map((teacher) => teacher.name), saved: Boolean(entries),
        ...(entries && { present: countOf(entries, "PRESENT"), absent: countOf(entries, "ABSENT"), leave: countOf(entries, "LEAVE") }),
        canRemind: !entries && teachers.length > 0 && canRemind(day),
        reminded: reminded.includes(grade),
      };
    }),
    absent: shown.flatMap(({ grade, key }) => (saved.get(key) || []).filter((row) => row.status === "ABSENT").sort(byRoll)
      .map((row) => ({ student: String(row.student), name: row.name, rollNumber: row.rollNumber || "", grade, days: inARow(key, row.student) }))),
  };
}

/** Ask the class teacher for a day that is not saved. Once a day for each class and day. */
export async function remindClassTeacher(school, { grade, day } = {}) {
  if (!isDay(day) || day > nepalDay() || !canRemind(day)) fail(`A teacher can fill in the last ${FILL_BACK} days only`);
  const one = (await classesOf(school)).find((row) => row.grade === grade);
  if (!one) fail("Choose a class");
  if (!one.teachers.length) fail(`${grade} has no class teacher yet`, 409);
  if (await DailyAttendance.exists({ school, grade: one.key, day })) fail("This class is already saved. Open the page again.", 409);
  if ((await remindedOn(school, day)).includes(grade)) fail("The class teacher was reminded today", 409);
  await notifyTeachers({
    teacherIds: one.teachers.map((teacher) => teacher.id),
    school,
    title: `Attendance to save: ${grade}`,
    message: day === nepalDay() ? "Today's attendance is not saved yet." : "An earlier day is not saved yet. Choose the day in Attendance.",
    href: "/teacher/attendance",
    metadata: { attendanceReminder: { grade, day, sent: nepalDay() } },
  });
}

/** One class, one month: how often each student came. Only saved days count. */
export async function schoolMonth(school, { grade, from, to }) {
  if (!isDay(from) || !isDay(to) || to < from || daysFrom(from, to) > 35) fail("Choose a month");
  const grades = await loadSchoolGrades(school);
  const open = grades.includes(grade) ? grade : grades[0];
  if (!open) return { grades, grade: "", schoolDays: 0, students: [] };
  const registers = await DailyAttendance.find({ school, grade: normalizeGradeValue(open), day: { $gte: from, $lte: to } }).select("day entries").sort({ day: 1 }).lean();
  const students = new Map();
  for (const entry of registers.flatMap((register) => register.entries)) {
    const id = String(entry.student);
    const row = students.get(id) || { student: id, PRESENT: 0, LEAVE: 0, ABSENT: 0 };
    row[entry.status] += 1;
    // The latest register has the name and roll number of now.
    students.set(id, { ...row, name: entry.name, rollNumber: entry.rollNumber || "" });
  }
  return {
    grades, grade: open, schoolDays: registers.length,
    students: [...students.values()].sort(byRoll).map(({ PRESENT, LEAVE, ABSENT, ...row }) => ({
      ...row, present: PRESENT, leave: LEAVE, absent: ABSENT, came: Math.round((PRESENT / (PRESENT + LEAVE + ABSENT)) * 100),
    })),
  };
}
