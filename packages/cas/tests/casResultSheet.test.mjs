import test from 'node:test';
import assert from 'node:assert/strict';
import {
  themeResult, subjectResultSheet, finalResult, subjectsNeedingCreditHours, usesResultSheet, gradeNumber,
} from '../lib/assessment/casResultSheet.js';

/**
 * Pinned to Pravyo_CAS_Rajesh_Pandey_Grade3_Demo_Result.pdf, the school's
 * worked example of the calculation. Every figure asserted here is printed in
 * that document.
 */

const digits = (text) => text.split('+').map(Number);

// Where the PDF prints only "Sum of N achievement scores = S", any N levels of
// 3 and 4 adding up to S reproduce the row.
function levelsSumming(count, sum) {
  const fours = sum - 3 * count;
  return [...Array(fours).fill(4), ...Array(count - fours).fill(3)];
}

const NEPALI = [
  '4+3+4+4+4+3+3+4+4+4+3',
  '3+3+3+3+3+4+3+3+3+3+3+4+3',
  '4+4+3+3+4+4+3+4+3+3+3+4+4+4+4',
  '4+4+4+3+4+4+4+3+4+4+4+3+3+4+4+3+3',
  '3+3+3+3+3+3+3+4+4+3+3+3+3+3+3+3+3+3',
  '4+3+3+4+4+3+3+3+3+3+3+4+3+3+3+3+3+4+3',
  '3+3+4+3+4+3+4+3+4+3+3+3+4+4+3+3+3+4+4+4',
  '3+3+4+3+3+3+4+3+3+3+3+3+4+4+4+4+3+4+3+3+3+3',
  '3+3+3+3+3+3+4+4+4+3+3+4+3+3+3+4+3+4+4+3+4+3',
  '3+4+3+3+4+3+4+4+3+4+4+4+3+3+4+3+3+4+4+3+4+3',
  '4+3+3+3+4+4+3+3+4+4+4+4+4+3+3+3+3+3+3+3+4+3',
].map((row, index) => ({ key: `NEP-${index + 1}`, levels: digits(row) }));

const ENGLISH = [
  [26, 88], [23, 72], [22, 69], [22, 72], [20, 64],
  [25, 78], [27, 84], [26, 81], [26, 80], [19, 58],
].map(([count, sum], index) => ({ key: `ENG-${index + 1}`, levels: levelsSumming(count, sum) }));

const MATHEMATICS = [
  '4+4+3', '4+3+4+3+4+4', '4+4+4+3+4+3', '3+4+4+4+4+4+4+3+4+4', '4+3+4+4+4+4', '3+4+4+4+4', '4',
].map((row, index) => ({ key: `MATH-${index + 1}`, levels: digits(row) }));

const OUR_SURROUNDING = [
  '4+4+3+3+3+3', '3+3+3', '3+3+3+3', '3+3+3+3', '3+3', '3+3', '3+3', '3', '2+3', '3+3+3+3',
].map((row, index) => ({ key: `SURR-${index + 1}`, levels: digits(row) }));

test('a theme row: full marks are assessments x 4, obtained is the sum of scores', () => {
  const row = themeResult(NEPALI[0]);
  assert.equal(row.assessments, 11);
  assert.equal(row.fullMarks, 44);
  assert.equal(row.obtained, 40);
  assert.equal(row.percent, 90.91);
  assert.equal(row.grade, 'A+');
  assert.deepEqual(row.scores, digits('4+3+4+4+4+3+3+4+4+4+3'));

  const sanchar = themeResult(OUR_SURROUNDING[8]);
  assert.equal(sanchar.percent, 62.5);
  assert.equal(sanchar.grade, 'B');
});

test('every theme row in the four subject sections matches the PDF', () => {
  const expected = {
    NEPALI: [90.91, 78.85, 90, 91.18, 77.78, 81.58, 86.25, 82.95, 84.09, 87.5, 85.23],
    ENGLISH: [84.62, 78.26, 78.41, 81.82, 80, 78, 77.78, 77.88, 76.92, 76.32],
    MATHEMATICS: [91.67, 91.67, 91.67, 95, 95.83, 95, 100],
    OUR_SURROUNDING: [83.33, 75, 75, 75, 75, 75, 75, 75, 62.5, 75],
  };
  const sections = { NEPALI, ENGLISH, MATHEMATICS, OUR_SURROUNDING };
  for (const [name, themes] of Object.entries(sections)) {
    assert.deepEqual(themes.map((theme) => themeResult(theme).percent), expected[name], name);
  }
});

test('a subject percentage pools every theme rather than averaging theme percentages', () => {
  const nepali = subjectResultSheet({ creditHours: 5, themes: NEPALI });
  assert.equal(nepali.obtained, 683);
  assert.equal(nepali.fullMarks, 804);
  assert.equal(nepali.percent, 84.95);
  assert.equal(nepali.grade, 'A');
  assert.equal(nepali.gradePoint, 3.6);
  assert.equal(nepali.weightedGradePoint, 18);

  const english = subjectResultSheet({ creditHours: 4, themes: ENGLISH });
  assert.deepEqual(
    [english.obtained, english.fullMarks, english.percent, english.grade, english.gradePoint],
    [746, 944, 79.03, 'B+', 3.2],
  );

  const maths = subjectResultSheet({ creditHours: 4, themes: MATHEMATICS });
  assert.deepEqual(
    [maths.obtained, maths.fullMarks, maths.percent, maths.grade, maths.gradePoint],
    [139, 148, 93.92, 'A+', 4],
  );

  const surrounding = subjectResultSheet({ creditHours: 8, themes: OUR_SURROUNDING });
  assert.deepEqual(
    [surrounding.obtained, surrounding.fullMarks, surrounding.percent, surrounding.grade],
    [91, 120, 75.83, 'B+'],
  );
  assert.equal(surrounding.weightedGradePoint, 25.6);
});

test('the final summary divides 90.4 by 26 for a GPA of 3.48', () => {
  const subjects = [
    subjectResultSheet({ creditHours: 5, themes: NEPALI }),
    subjectResultSheet({ creditHours: 4, themes: ENGLISH }),
    subjectResultSheet({ creditHours: 4, themes: MATHEMATICS }),
    subjectResultSheet({ creditHours: 8, themes: OUR_SURROUNDING }),
    // The PDF assumes 83.00% for the local subject.
    subjectResultSheet({ creditHours: 5, themes: [{ key: 'LOCAL', levels: levelsSumming(100, 332) }] }),
  ];
  assert.equal(subjects[4].percent, 83);
  assert.deepEqual(subjects.map((s) => s.weightedGradePoint), [18, 12.8, 16, 25.6, 18]);

  const summary = finalResult(subjects);
  assert.equal(summary.totalCreditHours, 26);
  assert.equal(summary.totalWeightedGradePoints, 90.4);
  assert.equal(summary.gpa, 3.48);
});

test('unassessed outcomes and themes are left out rather than scored zero', () => {
  const partial = themeResult({ key: 'T', levels: [4, null, 3, null] });
  assert.equal(partial.outcomeCount, 4);
  assert.equal(partial.assessments, 2);
  assert.equal(partial.fullMarks, 8);
  assert.equal(partial.percent, 87.5);

  const sheet = subjectResultSheet({ creditHours: 4, themes: [{ key: 't', levels: [4, null, 3, null] }] });
  assert.equal(sheet.assessments, 2);
  assert.equal(sheet.obtained, 7);
  assert.equal(sheet.percent, 87.5);
});

const graded = () => subjectResultSheet({ creditHours: 4, themes: [{ key: 'T', levels: [3, 3] }] });

test('a subject with nothing assessed has no grade, and the GPA waits for it', () => {
  const untouched = subjectResultSheet({ creditHours: 5, themes: [{ key: 'T', levels: [null, null] }] });
  assert.equal(untouched.percent, null);
  assert.equal(untouched.grade, null, 'not entered yet is never NG');
  assert.equal(untouched.weightedGradePoint, null);
  assert.equal(finalResult([untouched, graded()]).gpa, null);
  assert.equal(finalResult([untouched]).gpa, null);
});

test('an NG leaves the GPA open but its credit hours stay in the total', () => {
  // 1 of 4 is 25%, below 35%.
  const low = subjectResultSheet({ creditHours: 5, themes: [{ key: 'T', levels: [1, 1] }] });
  assert.equal(low.grade, 'NG');
  assert.equal(low.gradePoint, null);
  const summary = finalResult([low, graded()]);
  assert.equal(summary.gpa, null);
  assert.equal(summary.totalCreditHours, 9);
  assert.equal(summary.totalWeightedGradePoints, null, 'no half-finished sum is shown');
});

test("a subject the student didn't attempt is NG, with no marks made up", () => {
  const missed = subjectResultSheet({ creditHours: 5, themes: [{ key: 'T', levels: [null, null] }], notAttempted: true });
  assert.equal(missed.notAttempted, true);
  assert.equal(missed.grade, 'NG');
  assert.equal(missed.gradePoint, null);
  assert.equal(missed.percent, null);
  assert.equal(missed.obtained, 0);
  assert.equal(missed.assessments, 0);
  assert.equal(missed.remarkEn, 'Not graded');
  assert.equal(missed.remarkNe, 'अवर्गीकृत');
  assert.equal(finalResult([missed, graded()]).gpa, null);

  // Marks win: a mark entered later replaces "didn't attempt".
  const marked = subjectResultSheet({ creditHours: 5, themes: [{ key: 'T', levels: [4, null] }], notAttempted: true });
  assert.equal(marked.notAttempted, false);
  assert.equal(marked.grade, 'A+');
});

test('a subject not counted in the GPA keeps its grade and prints no credit hours', () => {
  const computer = subjectResultSheet({ creditHours: 3, countsInGpa: false, themes: [{ key: 'T', levels: [4] }] });
  assert.equal(computer.grade, 'A+');
  assert.equal(computer.creditHours, null);
  assert.equal(computer.weightedGradePoint, null);
  const summary = finalResult([computer, graded()]);
  assert.equal(summary.totalCreditHours, 4);
  assert.equal(summary.totalWeightedGradePoints, 12.8);
  assert.equal(summary.gpa, 3.2);
});

test('a subject with no themes in this exam does not hold back the GPA', () => {
  const notInExam = subjectResultSheet({ creditHours: 8, themes: [] });
  const summary = finalResult([notInExam, graded()]);
  assert.equal(summary.gpa, 3.2);
  assert.equal(summary.totalCreditHours, 4);
});

test('the final result is a number only: a GPA has no letter grade', () => {
  assert.deepEqual(Object.keys(finalResult([graded()])).sort(), ['gpa', 'totalCreditHours', 'totalWeightedGradePoints']);
});

test('Grades 1-5 need credit hours in every counted subject; pre-primary may use none at all', () => {
  const [maths, science] = [{ titleEn: 'Maths', creditHours: 5 }, { titleEn: 'Science', creditHours: null }];
  assert.deepEqual(subjectsNeedingCreditHours([science], 'Grade 3'), [science]);
  assert.deepEqual(subjectsNeedingCreditHours([maths, { ...science, countsInGpa: false }], 'Grade 3'), []);
  assert.deepEqual(subjectsNeedingCreditHours([science], 'UKG'), []);
  assert.deepEqual(subjectsNeedingCreditHours([maths, science], 'UKG'), [science]);
});

test('the step-wise result applies to Nursery, LKG, UKG and Grades 1-5 only', () => {
  // Nursery/LKG/UKG are below Grade 6 and use the same CAS method and format
  // as Grades 1-5 (owner, 2026-11-28).
  for (const grade of ['Nursery', 'LKG', 'UKG', 'l.k.g', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'कक्षा ५', '3']) {
    assert.equal(usesResultSheet(grade), true, grade);
  }
  // Grades 6-10 will be graded by rules not yet agreed; other names without
  // a number are not assumed to be primary grades.
  for (const grade of ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 12', 'कक्षा १०', 'Playgroup', '', null]) {
    assert.equal(usesResultSheet(grade), false, String(grade));
  }
  assert.equal(gradeNumber('Grade 10'), 10);
  assert.equal(gradeNumber('कक्षा १०'), 10);
});

