/**
 * Internal (school) exam results.
 *
 * Each subject has a marks structure (internalMarkScheme.js): a theory paper
 * (TH) and an internal assessment (INT) made of school-defined fields, both
 * typed against their real full marks. Nothing is rescaled:
 *
 *   internalObtained = sum of the field marks
 *   finalObtained    = theoryObtained + internalObtained
 *   finalPercent     = finalObtained / (TH full + INT full) × 100
 *
 * TH, INT and the final mark are each graded on their own percentage with the
 * bands CAS uses. Grades and grade points are never averaged. A subject
 * from a grade with no structure is one theory mark out of the exam's full
 * marks, exactly as before the split existed.
 *
 * Below 35%, or an exam the student didn't attempt, is NG. NG carries no grade
 * point, so the GPA stays "-" until every counted subject has one (owner,
 * 2026-12-23; the same rule as CAS). There is no pass or fail.
 *
 * Dependency-free apart from casGrading, so the server, the mark-entry grid
 * and the report card all use it.
 */
import { GRADE_BANDS, NOT_GRADED, calculateGpa, countsInGpa, gradeFor, subjectsWithoutCreditHours } from './casGrading.js';
import { entryColumns, hasInternal, legacyStructure, totalFullMarks } from './internalMarkScheme.js';

export const DEFAULT_FULL_MARKS = 100;

const round2 = (value) => Math.round(value * 100) / 100;
const isMarks = (value) => typeof value === 'number' && Number.isFinite(value);

/** The scale printed on the internal exam card. */
export const INTERNAL_GRADE_SCALE = [
  ...GRADE_BANDS.map((band, index) => ({
    range: index === 0 ? `${band.min} – 100` : `${band.min} – ${GRADE_BANDS[index - 1].min - 1}`,
    grade: band.grade,
    description: band.remarkEn.replace(/\b[a-z]/g, (c) => c.toUpperCase()),
    point: band.gradePoint.toFixed(1),
  })),
  { range: `Below ${GRADE_BANDS.at(-1).min}`, grade: 'NG', description: 'Not Graded', point: '-' },
];

/** Descriptions printed on the marks scale (owner's 50-mark table, 2026-11-19). */
const MARK_SCALE_DESCRIPTIONS = {
  'A+': { en: 'Outstanding', ne: 'सर्वोत्तम' },
  A: { en: 'Excellent', ne: 'अत्युत्तम' },
  'B+': { en: 'Very Good', ne: 'उत्कृष्ट' },
  B: { en: 'Good', ne: 'उत्तम' },
  'C+': { en: 'Satisfactory / Above Average', ne: 'सन्तोषजनक' },
  C: { en: 'Acceptable / Average', ne: 'ग्राह्य' },
  D: { en: 'Basic / Below Average', ne: 'आधारभूत' },
  NG: { en: 'Not Graded (needs grade increment or re-exam)', ne: 'अवर्गीकृत (ग्रेड वृद्धि/पुनः परीक्षा आवश्यक)' },
};

/**
 * The same bands written as scores for a paper of `fullMarks`, in steps of
 * `step` (50 marks → A+ 45.0 – 50.0, A 40.0 – 44.5 … D 17.5 – 19.5, NG below
 * 17.5). Display only: a score is still graded by its percentage, so this
 * scale and INTERNAL_GRADE_SCALE always agree.
 */
export function gradeScaleForMarks(fullMarks = 50, step = 0.5) {
  const fmt = (value) => value.toFixed(1);
  const lowOf = (min) => Math.ceil(round2((fullMarks * min) / 100) / step - 1e-9) * step;
  const rows = GRADE_BANDS.map((band, index) => {
    const low = lowOf(band.min);
    const high = index === 0 ? fullMarks : round2(lowOf(GRADE_BANDS[index - 1].min) - step);
    return {
      score: `${fmt(low)} – ${fmt(high)}`,
      percent: index === 0 ? `${band.min}% – 100%` : `${band.min}% – ${GRADE_BANDS[index - 1].min - 1}%`,
      grade: band.grade,
      point: band.gradePoint.toFixed(1),
      description: MARK_SCALE_DESCRIPTIONS[band.grade].en,
      descriptionNe: MARK_SCALE_DESCRIPTIONS[band.grade].ne,
    };
  });
  const lowest = GRADE_BANDS.at(-1).min;
  rows.push({
    score: `Below ${fmt(lowOf(lowest))}`,
    percent: `Below ${lowest}%`,
    grade: 'NG',
    point: '-',
    description: MARK_SCALE_DESCRIPTIONS.NG.en,
    descriptionNe: MARK_SCALE_DESCRIPTIONS.NG.ne,
  });
  return rows;
}

/** Full marks for one subject of an exam with no marks structure: its override, else the exam default. */
export function subjectFullMarks(exam, subjectId) {
  const override = (exam?.subjectFullMarks || []).find((row) => String(row.subject) === String(subjectId));
  return Number(override?.fullMarks) || Number(exam?.fullMarks) || DEFAULT_FULL_MARKS;
}

/** An exam the student didn't attempt: nothing more to enter, and no marks. */
const NOT_ATTEMPTED = { entered: true, obtained: null, percent: null, grade: NOT_GRADED.grade, gradePoint: null };

/** One graded part (TH or INT) once its marks are all in. */
function gradedPart(fullMarks, obtained) {
  if (!isMarks(obtained)) return { fullMarks, entered: false, obtained: null, percent: null, grade: null, gradePoint: null };
  const percent = round2((obtained / fullMarks) * 100);
  const graded = gradeFor(percent);
  return { fullMarks, entered: true, obtained: round2(obtained), percent, grade: graded.grade, gradePoint: graded.gradePoint };
}

/**
 * The entry for a subject, normalised: `{ theory, internal: { key: n }, absent }`.
 * `absent` is the stored name for "didn't attempt the exam". Accepts the old
 * `{ marks }` shape, which is a theory mark.
 */
function normalizeEntry(entry) {
  if (!entry) return { theory: null, internal: {}, absent: false };
  const internal = {};
  for (const [key, value] of Object.entries(entry.internal || {})) if (isMarks(value)) internal[key] = value;
  const theory = isMarks(entry.theory) ? entry.theory : (isMarks(entry.marks) ? Number(entry.marks) : null);
  return { theory, internal, absent: Boolean(entry.absent) };
}

/**
 * One subject's line.
 *
 * `subject.structure` is its marks structure (or `subject.fullMarks` for a
 * single theory mark). `entry` is the student's marks, or undefined when
 * nothing is entered. A blank is never read as 0: the line stays unentered
 * until every part is typed, or the student is marked "Didn't attempt".
 *
 * Didn't attempt is about the written paper (or the internal part, in a
 * subject without one): that paper and the subject are NG with no marks, and
 * the internal part keeps its own grade. Internal marks may be left blank, but
 * half-typed ones are still missing.
 */
export function subjectLine(subject, entry) {
  const structure = subject.structure || legacyStructure(subject.fullMarks);
  const fullMarks = totalFullMarks(structure);
  const columns = entryColumns(structure);
  const split = hasInternal(structure) && Number(structure.theoryFullMarks) > 0;
  const { theory, internal, absent } = normalizeEntry(entry);
  const valueOf = (column) => (column.part === 'theory' ? theory : internal[column.key]);

  const internalColumns = columns.filter((column) => column.part === 'internal');
  const internalEntered = internalColumns.length > 0 && internalColumns.every((column) => isMarks(valueOf(column)));
  const internalSoFar = round2(internalColumns.reduce((sum, column) => sum + (isMarks(valueOf(column)) ? valueOf(column) : 0), 0));
  const theoryPart = Number(structure.theoryFullMarks) > 0
    ? gradedPart(Number(structure.theoryFullMarks), theory)
    : null;
  const internalPart = hasInternal(structure)
    ? {
      ...gradedPart(Number(structure.internalFullMarks), internalEntered ? internalSoFar : null),
      soFar: internalSoFar,
      fields: (structure.fields || []).map((field) => ({
        id: field.id, name: field.name, fullMarks: Number(field.fullMarks),
        obtained: isMarks(internal[field.id]) ? internal[field.id] : null,
      })),
    }
    : null;

  const counted = countsInGpa(subject);
  const base = {
    id: String(subject.id),
    code: subject.code || '',
    titleEn: subject.titleEn || '',
    titleNe: subject.titleNe || '',
    creditHours: counted && Number.isFinite(subject.creditHours) ? subject.creditHours : null,
    countsInGpa: counted,
    fullMarks,
    split,
    theory: theoryPart,
    internal: internalPart,
  };

  if (absent && (!theoryPart || internalEntered || internalColumns.every((column) => !isMarks(valueOf(column))))) {
    return {
      ...base,
      theory: theoryPart && { ...theoryPart, ...NOT_ATTEMPTED },
      internal: theoryPart ? internalPart : { ...internalPart, ...NOT_ATTEMPTED },
      ...NOT_ATTEMPTED,
      partial: false,
      notAttempted: true,
    };
  }
  const typed = columns.filter((column) => isMarks(valueOf(column))).length;
  if (!columns.length || typed < columns.length) {
    return { ...base, entered: false, partial: typed > 0, notAttempted: absent, obtained: null, percent: null, grade: null, gradePoint: null };
  }

  const obtained = round2((theoryPart?.obtained || 0) + (internalPart?.obtained || 0));
  const percent = round2((obtained / fullMarks) * 100);
  const graded = gradeFor(percent);
  return { ...base, entered: true, partial: false, notAttempted: false, obtained, percent, grade: graded.grade, gradePoint: graded.gradePoint };
}

/**
 * A student's whole result for one exam.
 *
 * `subjects` are only the subjects this student takes, each with its
 * structure (or `fullMarks`). `marks` maps subject id → entry.
 */
export function internalExamResult({ subjects = [], marks = {} }) {
  const lines = subjects.map((subject) => subjectLine(subject, marks[String(subject.id)]));
  return { subjects: lines, ...examTotals(lines) };
}

/**
 * What a card says below its subjects, from their lines alone.
 *
 * GPA is weighted by credit hours like CAS. When the school has set no credit
 * hours at all for the grade, every subject counts equally instead; when only
 * some subjects have them, `needsCreditHours` lists the ids of the others.
 */
export function examTotals(lines) {
  const complete = lines.length > 0 && lines.every((line) => line.entered);
  const fullMarks = round2(lines.reduce((sum, line) => sum + line.fullMarks, 0));
  const obtained = lines.reduce((sum, line) => sum + (line.obtained || 0), 0);
  const anyCredit = lines.some((line) => line.creditHours > 0);
  const gpa = complete ? calculateGpa(anyCredit ? lines : lines.map((line) => ({ ...line, creditHours: 1 }))) : null;
  // A paper with no marks has no percentage, so neither has the whole exam.
  const marked = complete && lines.every((line) => !line.notAttempted);

  return {
    complete,
    split: lines.some((line) => line.split),
    fullMarks,
    obtained: round2(obtained),
    percent: marked && fullMarks ? round2((obtained / fullMarks) * 100) : null,
    gpa,
    needsCreditHours: subjectsWithoutCreditHours(lines).map((line) => line.id),
  };
}
