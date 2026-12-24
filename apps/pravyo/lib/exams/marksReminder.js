import UserNotification from "@/models/UserNotification";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { HttpError } from "@pravyo/cas/lib/http/casAccess";
import { kathmanduToday } from "@pravyo/core/casDates";

/**
 * "Remind teacher" on the Publish results page, for CAS and the Internal Exam.
 *
 * Works from the page's own check of one grade (what is missing, and who
 * enters it), so a teacher hears only about their own subjects. One alert per
 * teacher, exam and grade a day: the alert itself remembers that it was sent.
 */
const SHEETS = { CAS: "/teacher/exams/cas", INTERNAL: "/teacher/exams/internal" };

const remindedToday = (actor, kind, exams) => UserNotification.find({
  targetRole: "TEACHER",
  school: actor.school,
  "metadata.marksReminder.kind": kind,
  "metadata.marksReminder.day": kathmanduToday(),
  "metadata.marksReminder.exam": { $in: exams },
}).select("recipientTeacher metadata.marksReminder").lean();

const keyOf = (teacher, exam, grade) => `${teacher}|${exam}|${grade}`;
const keysOf = (rows) => new Set(rows.map(({ recipientTeacher, metadata }) => keyOf(recipientTeacher, metadata.marksReminder.exam, metadata.marksReminder.grade)));

/** "Mathematics: 1 mark missing (Ram)"; names only when every one of them fits. */
function missingText({ titleEn, missing, students }) {
  const names = missing === students.length ? ` (${students.join(", ")})` : "";
  return `${titleEn}: ${missing} mark${missing === 1 ? "" : "s"} missing${names}`;
}

/** Remind each teacher with marks still to enter in one grade. Returns names. */
export async function remindTeachers({ actor, kind, check }) {
  const { grade, exam, name, state, subjects } = check;
  if (!subjects.length) throw new HttpError(`No marks are missing in ${grade}.`, 409);
  const teachers = new Map(subjects.flatMap((subject) => subject.teachers).map((teacher) => [teacher.id, teacher]));
  if (!teachers.size) {
    throw new HttpError(`No teacher is assigned to ${subjects.map((subject) => subject.titleEn).join(", ")} in ${grade} yet.`, 409);
  }

  const sent = keysOf(await remindedToday(actor, kind, [exam]));
  const reminded = [];
  const already = [];
  for (const teacher of teachers.values()) {
    if (sent.has(keyOf(teacher.id, exam, grade))) {
      already.push(teacher.name);
      continue;
    }
    const own = subjects.filter((subject) => subject.teachers.some(({ id }) => id === teacher.id));
    const waiting = state === "NOT_STARTED"
      ? `No marks yet in ${own.map((subject) => subject.titleEn).join(", ")}.`
      : `${own.map(missingText).join(". ")}.`;
    await notifyTeachers({
      teacherIds: [teacher.id],
      school: actor.school,
      title: `Marks to enter: ${grade}`,
      message: `${name}. ${waiting}`,
      href: `${SHEETS[kind]}?${new URLSearchParams({ grade, exam, ...(kind === "CAS" ? { subject: own[0].id } : {}) })}`,
      metadata: { marksReminder: { kind, exam, grade, day: kathmanduToday() } },
    });
    reminded.push(teacher.name);
  }
  return { reminded, already };
}

/** Marks each grade of the page whose teachers have all been reminded today. */
export async function withReminders(actor, kind, overview) {
  if (!overview.grades.length) return overview;
  const sent = keysOf(await remindedToday(actor, kind, [...new Set(overview.grades.map((line) => line.exam))]));
  return {
    ...overview,
    grades: overview.grades.map((line) => {
      const teachers = line.subjects.flatMap((subject) => subject.teachers);
      return { ...line, reminded: teachers.length > 0 && teachers.every(({ id }) => sent.has(keyOf(id, line.exam, line.grade))) };
    }),
  };
}
