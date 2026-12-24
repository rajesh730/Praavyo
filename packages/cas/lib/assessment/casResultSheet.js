import { NOT_GRADED, calculateGpa, countsInGpa, subjectsWithoutCreditHours } from '@pravyo/core/casGrading';
import { gradeRank, isPrimaryLevel } from '@pravyo/core/gradeLevels';
import { summariseRows } from '../client/sheetTotals.js';

/**
 * The step-wise result sheet — theme, then subject, then GPA — laid out the
 * way the school's worked example (Pravyo_CAS_…_Grade3_Demo_Result.pdf) states
 * it:
 *
 *   theme      full marks = assessments × 4, obtained = sum of scores
 *   subject    percentage = total obtained / total full marks × 100
 *              (pooled across themes, NOT an average of theme percentages)
 *   GPA        Σ (credit hours × grade point) / Σ credit hours
 *
 * Only ASSESSED outcomes count as assessments. An outcome the teacher has not
 * reached yet is left out rather than scored zero, the same rule the book page
 * and `subjectResult` apply. Nothing is ever filled in for a missing mark: a
 * subject the student didn't attempt is NG only when the school or teacher says
 * so (owner, 2026-12-23).
 *
 * Pure: no database, no React. The arithmetic itself is `summariseRows`, so a
 * theme's figure here cannot disagree with the footer of its book page.
 */

/**
 * The highest grade this calculation applies to.
 *
 * The owner confirmed on 2026-09-24 that the method above is for Grades 1-5
 * only. Grades 6-10 will be graded differently, by rules not yet agreed, so
 * for them CAS records and shows continuous assessment but computes no
 * percentage, grade or GPA — showing a primary-school figure there would be
 * a wrong number presented as a real one.
 *
 * Nursery, LKG and UKG (owner, 2026-11-28) are below Grade 6, so they use CAS
 * and this same method and format as Grades 1-5 (packages/core/gradeLevels.js
 * isPrimaryLevel). There is no default curriculum for them yet.
 */
export const RESULT_SHEET_MAX_GRADE = 5;

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

/** "Grade 3" → 3, "कक्षा ५" → 5; null when the name carries no number. */
export function gradeNumber(grade) {
  const latin = String(grade ?? '').replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS.indexOf(d));
  const match = /\d+/.exec(latin);
  return match ? Number(match[0]) : null;
}

/** Whether a grade's results are calculated by this step-wise sheet: Nursery, LKG, UKG and Grades 1-5. */
export function usesResultSheet(grade) {
  return isPrimaryLevel(grade);
}

/**
 * Counted subjects of a CAS result whose credit hours are still missing. From
 * Grade 1 every one needs them. A pre-primary class may leave all of them out
 * (its card prints no GPA), but not only some.
 */
export function subjectsNeedingCreditHours(subjects, grade) {
  return subjectsWithoutCreditHours(subjects, { required: gradeRank(grade) >= 1 });
}

export const RESULT_SHEET_UNAVAILABLE =
  'Result calculation for Grades 6-10 has not been set up yet. Assessment can still be recorded.';

const isUnassessed = (level) => level === null || level === undefined;

/** Totals over accepted levels; an unassessed outcome is left out. */
const totalsFor = (levels) => summariseRows(
  levels.map((acceptedLevel, index) => ({ outcome: String(index), acceptedLevel })),
);

function round2(value) {
  return Math.round(value * 100) / 100;
}

/** One theme row: `levels` are accepted levels in outcome order, null if unassessed. */
export function themeResult({ levels = [], ...theme }) {
  const totals = totalsFor(levels);
  return {
    key: theme.key,
    titleEn: theme.titleEn || '',
    titleNe: theme.titleNe || '',
    sequence: theme.sequence ?? null,
    outcomeCount: totals.outcomeCount,
    assessments: totals.assessedCount,
    fullMarks: totals.assessedFullMarks,
    scores: levels.filter((level) => !isUnassessed(level)),
    obtained: totals.obtained,
    percent: totals.percent,
    grade: totals.grade,
    gradePoint: totals.gradePoint,
  };
}

/**
 * One subject section: its theme table and the footer line under it.
 *
 * `notAttempted` — the school or teacher marked "Didn't attempt": the subject
 * is NG with no marks. It counts only while nothing is assessed; a mark
 * entered later wins. `countsInGpa: false` keeps the grade but prints no
 * credit hours.
 */
export function subjectResultSheet({ creditHours = null, themes = [], notAttempted = false, ...subject }) {
  const totals = totalsFor(themes.flatMap((theme) => theme.levels || []));
  const missed = Boolean(notAttempted) && totals.outcomeCount > 0 && totals.assessedCount === 0;
  const { gradePoint, grade, remarkEn, remarkNe } = missed ? NOT_GRADED : totals;
  const counted = countsInGpa(subject);
  const hours = counted ? creditHours : null;
  return {
    themes: themes.map(themeResult),
    outcomeCount: totals.outcomeCount,
    assessments: totals.assessedCount,
    fullMarks: totals.assessedFullMarks,
    obtained: totals.obtained,
    percent: totals.percent,
    grade,
    gradePoint,
    remarkEn,
    remarkNe,
    notAttempted: missed,
    countsInGpa: counted,
    creditHours: hours,
    weightedGradePoint: gradePoint !== null && Number.isFinite(hours) && hours > 0
      ? round2(hours * gradePoint)
      : null,
  };
}

/**
 * The final summary across subjects: a GPA and nothing else — a GPA is a
 * number, a letter belongs to one subject. A subject with no themes in this
 * result is not part of it. The GPA stays null until every counted subject
 * has a grade point (`calculateGpa`), so the printed "90.4 / 26" always
 * divides to the printed GPA.
 */
export function finalResult(subjects = []) {
  const counted = subjects.filter((subject) => countsInGpa(subject) && subject.outcomeCount > 0);
  const gpa = calculateGpa(counted);
  return {
    totalCreditHours: counted.reduce((sum, subject) => sum + (subject.creditHours || 0), 0),
    totalWeightedGradePoints: gpa === null
      ? null
      : round2(counted.reduce((sum, subject) => sum + subject.creditHours * subject.gradePoint, 0)),
    gpa,
  };
}
