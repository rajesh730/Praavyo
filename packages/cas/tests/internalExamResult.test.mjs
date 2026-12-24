import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeFor } from '@pravyo/core/casGrading';
import { INTERNAL_GRADE_SCALE, examTotals, gradeScaleForMarks, internalExamResult, subjectFullMarks } from '@pravyo/core/internalExamResult';
import { entryColumns, entryConflicts, entryFromRow, structureProblems } from '@pravyo/core/internalMarkScheme';

const subject = (id, fullMarks = 100, creditHours = null) => ({
  id,
  titleEn: id,
  fullMarks,
  creditHours,
  structure: { theoryFullMarks: 50, internalFullMarks: 50, fields: [] },
});

test('uses a 50 TH + 50 INT structure', () => {
  const result = internalExamResult({ subjects: [subject('math')], marks: { math: { theory: 40, internal: { INT: 40 } } } });
  assert.equal(result.subjects[0].fullMarks, 100);
  assert.equal(result.subjects[0].percent, 80);
  assert.equal(result.subjects[0].grade, 'A');
});

test('totals, percentage and grades across subjects', () => {
  const result = internalExamResult({
    subjects: [subject('math'), subject('science'), subject('english')],
    marks: { math: { theory: 25, internal: { INT: 25 } }, science: { theory: 21, internal: { INT: 21 } }, english: { theory: 16.5, internal: { INT: 16.5 } } },
  });
  assert.equal(result.complete, true);
  assert.equal(result.obtained, 125);
  assert.equal(result.fullMarks, 300);
  assert.equal(result.percent, 41.67);
  // English is 33%, NG: the GPA waits (owner, 2026-12-23).
  assert.equal(result.subjects[2].grade, 'NG');
  assert.equal(result.gpa, null);

  // No credit hours set anywhere: every subject weighs the same (2.4, 2.0, 2.0).
  const graded = internalExamResult({
    subjects: [subject('math'), subject('science'), subject('english')],
    marks: { math: { theory: 25, internal: { INT: 25 } }, science: { theory: 21, internal: { INT: 21 } }, english: { theory: 20, internal: { INT: 20 } } },
  });
  assert.equal(graded.gpa, 2.13);
});

test('a missing mark leaves the result incomplete', () => {
  const missing = internalExamResult({ subjects: [subject('math'), subject('science')], marks: { math: { theory: 30, internal: { INT: 30 } } } });
  assert.equal(missing.complete, false);
  assert.equal(missing.percent, null);
  assert.equal(missing.gpa, null);
});

test('uses per-subject full marks', () => {
  const exam = { fullMarks: 50, subjectFullMarks: [{ subject: 'computer', fullMarks: 25 }] };
  assert.equal(subjectFullMarks(exam, 'computer'), 25);
  assert.equal(subjectFullMarks(exam, 'math'), 50);
});

// ── TH/INT marks structure (owner spec 2026-11-19) ──────────────────────────
const fields = (...marks) => marks.map((fullMarks, index) => ({ id: `field${index + 1}`, name: `Field ${index + 1}`, fullMarks }));
const structured = (id, theoryFullMarks, internalFullMarks, fieldList = [], creditHours = null) => ({
  id, titleEn: id, creditHours, structure: { theoryFullMarks, internalFullMarks, fields: fieldList },
});
const internalOf = (...marks) => Object.fromEntries(marks.map((value, index) => [`field${index + 1}`, value]));

test('50/50: TH 42 + INT (10+8+9+9+10 = 46) = 88/100, no rescaling', () => {
  const science = structured('science', 50, 50, fields(10, 10, 10, 10, 10), 4);
  const result = internalExamResult({ subjects: [science], marks: { science: { theory: 42, internal: internalOf(10, 8, 9, 9, 10) } } });
  const line = result.subjects[0];
  assert.equal(line.theory.obtained, 42);
  assert.equal(line.theory.fullMarks, 50);
  assert.equal(line.internal.obtained, 46);
  assert.equal(line.obtained, 88);
  assert.equal(line.fullMarks, 100);
  assert.equal(line.percent, 88);
  // TH 84% → A, INT 92% → A+, final 88% → A. Grades are never averaged.
  assert.equal(line.theory.grade, 'A');
  assert.equal(line.internal.grade, 'A+');
  assert.equal(line.grade, 'A');
  assert.equal(line.gradePoint, 3.6);
  assert.equal(result.gpa, 3.6);
});

test('60/40 and 75/25 use their own full marks', () => {
  const sixty = internalExamResult({
    subjects: [structured('math', 60, 40, fields(10, 10, 10, 10))],
    marks: { math: { theory: 48, internal: internalOf(8, 9, 8, 9) } },
  }).subjects[0];
  assert.equal(sixty.internal.obtained, 34);
  assert.equal(sixty.obtained, 82);
  assert.equal(sixty.fullMarks, 100);
  assert.equal(sixty.theory.percent, 80);

  // No fields: INT is typed as one number.
  const seventyFive = internalExamResult({
    subjects: [structured('english', 75, 25)],
    marks: { english: { theory: 68, internal: { INT: 22 } } },
  }).subjects[0];
  assert.equal(seventyFive.obtained, 90);
  assert.equal(seventyFive.grade, 'A+');
});

test('a blank field is not zero: the subject stays unentered and ungraded', () => {
  const result = internalExamResult({
    subjects: [structured('science', 50, 50, fields(10, 10, 10, 10, 10))],
    marks: { science: { theory: 42, internal: internalOf(10, 8, 9, 9) } },
  });
  const line = result.subjects[0];
  assert.equal(line.entered, false);
  assert.equal(line.partial, true);
  assert.equal(line.obtained, null);
  assert.equal(line.grade, null);
  assert.equal(line.internal.obtained, null);
  assert.equal(line.internal.soFar, 36);
  assert.equal(result.complete, false);
  assert.equal(result.gpa, null);

  const zero = internalExamResult({
    subjects: [structured('science', 50, 50, fields(10, 10, 10, 10, 10))],
    marks: { science: { theory: 42, internal: internalOf(10, 8, 9, 9, 0) } },
  });
  assert.equal(zero.subjects[0].entered, true);
  assert.equal(zero.subjects[0].obtained, 78);
});

test('below 35% is NG with no grade point, so the GPA stays open', () => {
  assert.equal(gradeFor(34.99).grade, 'NG');
  assert.equal(gradeFor(35).grade, 'D');
  // 44.5/50 = 89% → A; 17.5/50 = 35% → D (the owner's out-of-50 table).
  assert.equal(gradeFor((44.5 / 50) * 100).grade, 'A');
  assert.equal(gradeFor((17.5 / 50) * 100).grade, 'D');
  const result = internalExamResult({
    subjects: [subject('math'), subject('science')],
    marks: { math: { theory: 50, internal: { INT: 50 } }, science: { theory: 5, internal: { INT: 5 } } },
  });
  assert.equal(result.subjects[1].grade, 'NG');
  assert.equal(result.subjects[1].gradePoint, null);
  assert.equal(result.complete, true, 'NG is a result, not a missing mark');
  assert.equal(result.gpa, null);
  assert.equal(INTERNAL_GRADE_SCALE.at(-1).point, '-');
  assert.equal(INTERNAL_GRADE_SCALE[1].range, '80 – 89');
});

// ── Didn't attempt (owner, 2026-12-23): NG, never a zero ────────────────────
const FIVE = [10, 10, 10, 10, 10];
const science = () => structured('science', 50, 50, fields(...FIVE), 4);
const lineOf = (subjectRow, entry) => internalExamResult({ subjects: [subjectRow], marks: { [subjectRow.id]: entry } }).subjects[0];

test("a student who didn't attempt the written paper is NG, and the internal grade stays", () => {
  const line = lineOf(science(), { internal: internalOf(10, 9, 9, 10, 10), absent: true });
  assert.equal(line.notAttempted, true);
  assert.equal(line.entered, true, 'nothing more to enter');
  assert.deepEqual([line.theory.grade, line.theory.obtained], ['NG', null]);
  assert.deepEqual([line.internal.grade, line.internal.obtained], ['A+', 48]);
  assert.deepEqual([line.grade, line.gradePoint, line.obtained, line.percent], ['NG', null, null, null]);
});

test("one paper not attempted leaves the GPA and the overall percentage open", () => {
  const math = structured('math', 50, 50, [], 4);
  const result = internalExamResult({
    subjects: [math, science()],
    marks: { math: { theory: 45, internal: { INT: 45 } }, science: { internal: internalOf(...FIVE), absent: true } },
  });
  assert.equal(result.complete, true);
  assert.equal(result.gpa, null);
  assert.equal(result.percent, null);
});

test("didn't attempt with no internal marks is complete; half-typed internal marks are still missing", () => {
  const nothing = lineOf(science(), { absent: true });
  assert.equal(nothing.entered, true);
  assert.equal(nothing.grade, 'NG');
  assert.equal(nothing.internal.grade, null, 'no internal marks, so no internal grade is claimed');

  const half = lineOf(science(), { internal: internalOf(10, 9), absent: true });
  assert.equal(half.entered, false);
  assert.equal(half.partial, true);
  assert.equal(half.notAttempted, true);
  assert.equal(half.grade, null);
});

test("in a subject with no written paper, didn't attempt means the internal part", () => {
  const craft = lineOf(structured('craft', 0, 50, [], 2), { absent: true });
  assert.equal(craft.entered, true);
  assert.equal(craft.theory, null);
  assert.equal(craft.internal.grade, 'NG');
  assert.equal(craft.grade, 'NG');
});

// ── Credit hours ────────────────────────────────────────────────────────────
test('a subject not counted in the GPA keeps its grade and shows no credit hours', () => {
  const computer = { ...structured('computer', 50, 50, [], 3), countsInGpa: false };
  const result = internalExamResult({
    subjects: [structured('math', 50, 50, [], 4), computer],
    marks: { math: { theory: 45, internal: { INT: 45 } }, computer: { theory: 5, internal: { INT: 5 } } },
  });
  assert.equal(result.subjects[1].grade, 'NG');
  assert.equal(result.subjects[1].creditHours, null);
  assert.equal(result.subjects[1].countsInGpa, false);
  assert.equal(result.gpa, 4);
  assert.deepEqual(result.needsCreditHours, []);
});

test('names the subjects whose credit hours are missing while others have them', () => {
  const marks = { math: { theory: 45, internal: { INT: 45 } }, science: { theory: 45, internal: { INT: 45 } } };
  const some = internalExamResult({ subjects: [structured('math', 50, 50, [], 4), structured('science', 50, 50)], marks });
  assert.deepEqual(some.needsCreditHours, ['science']);
  assert.equal(some.gpa, null);

  // No hours in the whole grade: every subject counts equally, nothing is asked.
  const none = internalExamResult({ subjects: [structured('math', 50, 50), structured('science', 50, 50)], marks });
  assert.deepEqual(none.needsCreditHours, []);
  assert.equal(none.gpa, 4);
});

test('the result carries no letter for the GPA', () => {
  assert.equal('overallGrade' in internalExamResult({ subjects: [subject('math')], marks: {} }), false);
});

test('a corrected card adds up from its subject lines alone, like a new one', () => {
  for (const math of [{ theory: 40, internal: { INT: 45 } }, { absent: true, internal: { INT: 45 } }, { theory: 40 }]) {
    const { subjects, ...totals } = internalExamResult({
      subjects: [subject('math', 100, 4), subject('science', 100, 5)], marks: { math, science: { theory: 25, internal: { INT: 25 } } },
    });
    assert.deepEqual(examTotals(subjects), totals);
  }
});

test('theory and internal contribute to one subject grade', () => {
  const science = structured('science', 50, 50, fields(25, 25));
  // TH 15/50 + INT 48/50 = 63/100, graded by the overall subject percentage.
  const marks = { science: { theory: 15, internal: internalOf(24, 24) } };
  const result = internalExamResult({ subjects: [science], marks }).subjects[0];
  assert.equal(result.grade, 'B');
  assert.equal(result.gradePoint, 2.8);
});

test('structure validation: TH + INT = total, fields must fill INT exactly', () => {
  assert.deepEqual(structureProblems({ theoryFullMarks: 50, internalFullMarks: 50, fields: fields(10, 10, 10, 10, 10) }, { totalFullMarks: 100 }), []);
  assert.deepEqual(structureProblems({ theoryFullMarks: 50, internalFullMarks: 50, fields: fields(20, 10, 10, 10) }), []);
  assert.deepEqual(structureProblems({ theoryFullMarks: 75, internalFullMarks: 25, fields: [] }, { totalFullMarks: 100 }), []);
  assert.match(structureProblems({ theoryFullMarks: 50, internalFullMarks: 40 }, { totalFullMarks: 100 })[0], /not the total of 100/);
  const short = structureProblems({ theoryFullMarks: 50, internalFullMarks: 50, fields: fields(10, 10, 10) });
  assert.deepEqual(short, ['Allocated internal marks: 30/50. Please allocate the remaining 20 marks.']);
  const twice = structureProblems({ theoryFullMarks: 50, internalFullMarks: 20, fields: [{ id: 'aaaa', name: 'Test', fullMarks: 10 }, { id: 'bbbb', name: 'test', fullMarks: 10 }] });
  assert.match(twice[0], /listed twice/);
});

test('columns, old rows, and marks that would no longer fit', () => {
  const structure = { theoryFullMarks: 50, internalFullMarks: 20, fields: fields(10, 10) };
  assert.deepEqual(entryColumns(structure).map((column) => column.key), ['TH', 'field1', 'field2']);
  // A row saved before the split: its single mark is theory.
  assert.deepEqual(entryFromRow({ marks: 40, absent: false }), { theory: 40, internal: {}, absent: false });
  assert.deepEqual(entryConflicts(structure, { theory: 45, internal: { field1: 9 } }), []);
  assert.equal(entryConflicts({ ...structure, theoryFullMarks: 40 }, { theory: 45, internal: {} }).length, 1);
  assert.equal(entryConflicts({ ...structure, fields: fields(20) }, { theory: 1, internal: { field2: 5 } }).length, 1);
});

test('the 50-mark scale matches the owner table and the percentage grades', () => {
  const scale = gradeScaleForMarks(50);
  assert.deepEqual(scale.map((row) => row.score), [
    '45.0 – 50.0', '40.0 – 44.5', '35.0 – 39.5', '30.0 – 34.5', '25.0 – 29.5', '20.0 – 24.5', '17.5 – 19.5', 'Below 17.5',
  ]);
  assert.deepEqual(scale.map((row) => row.grade), ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'NG']);
  assert.deepEqual(scale.map((row) => row.point), ['4.0', '3.6', '3.2', '2.8', '2.4', '2.0', '1.6', '-']);
  assert.equal(scale[0].percent, '90% – 100%');
  assert.equal(scale[6].percent, '35% – 39%');
  assert.equal(scale[7].percent, 'Below 35%');
  // There is no pass or fail in the grading system (owner, 2026-12-23).
  assert.ok(scale.every((row) => !/fail|pass/i.test(row.description)));
  assert.match(scale[7].description, /^Not Graded/);
  assert.equal(scale[5].descriptionNe, 'ग्राह्य');
  // Every boundary score grades the same way as its percentage.
  assert.equal(gradeFor((44.5 / 50) * 100).grade, 'A');
  assert.equal(gradeFor((17.5 / 50) * 100).grade, 'D');
  assert.equal(gradeFor((17 / 50) * 100).grade, 'NG');
});
