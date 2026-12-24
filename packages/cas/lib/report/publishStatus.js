/** Names shown under a subject before "and 3 more". */
const NAMES_SHOWN = 3;

/**
 * One grade's line on the Publish results page, for CAS and the Internal Exam
 * alike. Pure over what the publisher itself works from, so the page can never
 * call a grade ready that publishing would then refuse.
 *
 * `published` is how many cards are out, `pending` how many students still
 * need one, `missing` every subject one of them has no complete mark in, and
 * `teachers` who enters each subject's marks, by subject id. `partly` says a
 * partly marked subject may go out once the school accepts it (CAS only).
 *
 * The state is what the school has to do next:
 *   EMPTY         nothing of this grade is in the exam
 *   PUBLISHED     out; a student who joined later has no mark yet, so waits
 *   NOT_STARTED   nobody has a mark yet
 *   MISSING       a subject without marks stops the publishing
 *   CREDIT_HOURS  a counted subject has no credit hours
 *   PARTLY        the marks entered may go out as they are, or be completed
 *   READY         can go out now
 */
export function gradeLine({
  grade, exam, published = 0, pending = 0, started = false, missing = [], needsCreditHours = [], teachers = new Map(), partly = false,
}) {
  const blank = partly ? missing.filter((row) => !row.assessed) : missing;
  const state = () => {
    if (published && (!pending || !started)) return 'PUBLISHED';
    if (!pending) return 'EMPTY';
    if (!started) return 'NOT_STARTED';
    if (blank.length) return 'MISSING';
    if (needsCreditHours.length) return 'CREDIT_HOURS';
    return missing.length ? 'PARTLY' : 'READY';
  };
  return {
    grade,
    exam,
    state: state(),
    total: published + pending,
    published,
    toPublish: pending,
    missingMarks: missing.length,
    subjects: bySubject(missing, teachers),
    needsCreditHours,
  };
}

function bySubject(missing, teachers) {
  const subjects = new Map();
  for (const row of missing) {
    if (!subjects.has(row.subject)) {
      subjects.set(row.subject, {
        id: row.subject, titleEn: row.subjectEn, titleNe: row.subjectNe, missing: 0, students: [], teachers: teachers.get(row.subject) || [],
      });
    }
    const subject = subjects.get(row.subject);
    subject.missing += 1;
    if (subject.students.length < NAMES_SHOWN) subject.students.push(row.name);
  }
  return [...subjects.values()];
}
