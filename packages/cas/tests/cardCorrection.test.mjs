import test from 'node:test';
import assert from 'node:assert/strict';
import { entryAfter, entryColumns } from '@pravyo/core/internalMarkScheme';
import { CORRECTION_KINDS, changeText, stillNeeded } from '../lib/client/cardCorrection.js';
import { scoreRegular } from '../lib/client/scoreDraft.js';
import { setNotAttempted, typeCell } from '../lib/client/markCells.js';

const { CAS, INTERNAL } = CORRECTION_KINDS;
const TODAY = '2026-12-24';

const row = (outcome, level = null, revision = level ? 1 : 0) => ({
  outcome, revision, regularLevel: level, regularDate: level ? '2026-06-01' : '', remedialLevel: null, remedialDate: '', acceptedLevel: level,
});
const maths = (levels, over) => ({
  id: 'mat', titleEn: 'Mathematics', titleNe: 'गणित', grade: 'A', obtained: 13, fullMarks: 16, notAttempted: false,
  pages: [
    { themeKey: 'T1', rows: [row('a', levels[0]), row('b', levels[1])] },
    { themeKey: 'T2', rows: [row('c', levels[2]), row('d', levels[3])] },
  ], ...over,
});
/** The draft after these scores are chosen: { outcome: level }. */
const choose = (draft, levels) => ({
  ...draft, scores: Object.entries(levels).reduce((scores, [outcome, level]) => ({ ...scores, [outcome]: scoreRegular(scores[outcome], level, TODAY) }), draft.scores),
});

test('CAS: a subject nobody touched is no correction', () => {
  const subject = maths([3, 3, 3, 4]);
  assert.equal(CAS.review(subject, CAS.start(subject)), null);
  const missed = maths([null, null, null, null], { grade: 'NG', obtained: null, notAttempted: true });
  assert.equal(CAS.review(missed, CAS.start(missed)), null);
});

test('CAS: a changed score sends only that score, and shows the grade it gives', () => {
  const subject = maths([3, 3, 3, 4]);
  const { missing, send, from, to } = CAS.review(subject, choose(CAS.start(subject), { c: 1 }));
  assert.equal(missing, 0);
  assert.deepEqual([from.grade, to.grade, to.obtained], ['A', 'B', 11]);
  assert.deepEqual(send, { subject: 'mat', pages: [{ themeKey: 'T2', rows: [{ outcome: 'c', revision: 1, regularDate: '2026-06-01', regularLevel: 1, remedialDate: '', remedialLevel: null }] }] });
});

test('CAS: a student who took the exam later needs every score', () => {
  const subject = maths([null, null, null, null], { grade: 'NG', obtained: null, notAttempted: true });
  const started = { ...CAS.start(subject), notAttempted: false };
  assert.equal(CAS.review(subject, started).missing, 4);
  assert.equal(CAS.review(subject, choose(started, { a: 4, b: 4 })).missing, 2);
  const done = CAS.review(subject, choose(started, { a: 4, b: 4, c: 4, d: 3 }));
  assert.equal(done.missing, 0);
  assert.equal(done.to.grade, 'A+');
  assert.deepEqual(done.send.pages.map((page) => page.rows.map(({ outcome }) => outcome)), [['a', 'b'], ['c', 'd']]);
});

test('CAS: a score the card never had may stay blank, but a cleared one is asked for', () => {
  const subject = maths([3, 3, 3, null]);
  assert.equal(CAS.review(subject, choose(CAS.start(subject), { a: 4 })).missing, 0);
  assert.equal(CAS.review(subject, choose(CAS.start(subject), { a: null })).missing, 1);
  assert.equal(CAS.review(subject, choose(CAS.start(subject), { a: null, b: null, c: null })).missing, 4);
});

test("CAS: Didn't attempt sends that alone", () => {
  const subject = maths([3, 3, 3, 4]);
  const { missing, send, to } = CAS.review(subject, { ...choose(CAS.start(subject), { a: 1 }), notAttempted: true });
  assert.deepEqual([missing, to.grade, send], [0, 'NG', { subject: 'mat', notAttempted: true }]);
});

test('CAS: a subject whose outcomes are all gone has no marks to give', () => {
  const subject = { ...maths([]), grade: 'NG', notAttempted: true, pages: [] };
  assert.equal(CAS.review(subject, { ...CAS.start(subject), notAttempted: false }).missing, 1);
});

const structure = { theoryFullMarks: 50, internalFullMarks: 50, fields: [{ id: 'proj', name: 'Project', fullMarks: 20 }, { id: 'test', name: 'Class test', fullMarks: 30 }] };
const nepali = (entry, over) => ({
  id: 'nep', titleEn: 'Nepali', titleNe: 'नेपाली', grade: 'A', obtained: 84, notAttempted: false,
  structure, columns: entryColumns(structure), fullMarks: 100, entry, ...over,
});
const [TH, PROJECT] = entryColumns(structure);
const marked = { theory: 40, internal: { proj: 18, test: 26 }, absent: false };
const missed = nepali({ theory: null, internal: { proj: 18, test: 26 }, absent: true }, { grade: 'NG', obtained: null, notAttempted: true });

test('Internal Exam: a subject nobody touched is no correction', () => {
  const subject = nepali(marked);
  assert.equal(INTERNAL.review(subject, INTERNAL.start(subject)), null);
});

test('Internal Exam: the written paper taken later gives the subject its grade', () => {
  const { missing, invalid, from, to, send } = INTERNAL.review(missed, typeCell(missed, missed.entry, {}, TH, '30'));
  assert.deepEqual([missing, invalid, from.grade, to.grade, to.obtained], [0, 0, 'NG', 'B+', 74]);
  assert.deepEqual(send, { subject: 'nep', theory: 30, absent: false });
});

test("Internal Exam: taking Didn't attempt off asks for the written mark", () => {
  assert.equal(INTERNAL.review(missed, setNotAttempted(missed, missed.entry, {}, false)).missing, 1);
});

test("Internal Exam: Didn't attempt keeps the internal marks", () => {
  const subject = nepali(marked);
  const { missing, to, send } = INTERNAL.review(subject, setNotAttempted(subject, marked, {}, true));
  assert.deepEqual([missing, to.grade, send], [0, 'NG', { subject: 'nep', absent: true }]);
});

test('Internal Exam: a mark above the full marks is not a mark', () => {
  const subject = nepali(marked);
  assert.equal(INTERNAL.review(subject, typeCell(subject, marked, {}, PROJECT, '25')).invalid, 1);
});

test('what is sent, and where', () => {
  assert.equal(CAS.load('r1'), '/api/cas/results/correct?report=r1');
  assert.equal(INTERNAL.load('r1'), '/api/cas/internal-exams/correct?report=r1');
  const reviews = [{ send: { subject: 'mat', notAttempted: true } }];
  assert.deepEqual(CAS.save('r1', { reviews, reason: 'Took it later', corrections: 2 }), ['/api/cas/results/correct', {
    method: 'POST', body: { report: 'r1', reason: 'Took it later', corrections: 2, subjects: [{ subject: 'mat', notAttempted: true }] },
  }]);
  assert.deepEqual(INTERNAL.save('r1', { reviews, reason: 'Took it later', corrections: 0 })[1].body.entries, [{ subject: 'mat', notAttempted: true }]);
});

test('a change in words', () => {
  const t = (en) => en;
  const change = (from, to) => changeText({ titleEn: 'Mathematics', titleNe: 'गणित', from, to }, t);
  assert.equal(change({ grade: 'NG', obtained: null }, { grade: 'A', obtained: 80 }), 'Mathematics: NG → A');
  assert.equal(change({ grade: 'A', obtained: 80 }, { grade: 'A', obtained: 82 }), 'Mathematics: A (80 → 82 marks)');
  assert.equal(change({ grade: 'A', obtained: 80 }, { grade: 'A', obtained: 80 }), 'Mathematics: A');
  assert.equal(changeText({ titleEn: 'Mathematics', titleNe: 'गणित', from: { grade: 'A', obtained: 1 }, to: { grade: 'A', obtained: 2 } }, (en, ne) => ne), 'गणित: A (1 → 2 अङ्क)');
});

test('what still stops a correction, one thing at a time', () => {
  const review = (over) => ({ titleEn: 'Mathematics', titleNe: 'गणित', missing: 0, invalid: 0, ...over });
  const still = (reviews, reason, t = (en) => en) => stillNeeded({ reviews, reason }, t);
  assert.equal(still([], 'Typed wrongly'), 'Choose a subject and change its marks.');
  assert.equal(still([review({ missing: 2, invalid: 1 })], ''), 'Check the red mark in Mathematics.');
  assert.equal(still([review(), review({ titleEn: 'Nepali', missing: 1 })], ''), 'Nepali still needs 1 mark.');
  assert.equal(still([review({ missing: 3 })], ''), 'Mathematics still needs 3 marks.');
  assert.equal(still([review()], ' a '), 'Write the reason.');
  assert.equal(still([review()], 'Typed wrongly'), '');
  for (const rows of [[], [review({ invalid: 1 })], [review({ missing: 3 })], [review()]]) {
    assert.match(still(rows, '', (_, ne) => ne), /[\u0900-\u097F]/, 'every hint has its Nepali');
  }
});

test('marks after a change: a mark takes NG off its own exam, and NG clears that exam only', () => {
  const columns = entryColumns(structure);
  assert.deepEqual(entryAfter(columns, missed.entry, { theory: 30 }), { theory: 30, internal: { proj: 18, test: 26 }, absent: false });
  assert.deepEqual(entryAfter(columns, missed.entry, { internal: { proj: 19 } }), { theory: null, internal: { proj: 19, test: 26 }, absent: true });
  assert.deepEqual(entryAfter(columns, marked, { absent: true, theory: 12 }), { theory: null, internal: marked.internal, absent: true });
  assert.deepEqual(entryAfter(columns, marked, { internal: { test: null } }), { theory: 40, internal: { proj: 18 }, absent: false });
  const practical = columns.slice(1);
  assert.deepEqual(entryAfter(practical, { theory: null, internal: {}, absent: true }, { internal: { proj: 10 } }), { theory: null, internal: { proj: 10 }, absent: false });
  assert.deepEqual(entryAfter(practical, marked, { absent: true }).internal, {});
  assert.deepEqual(entryAfter(columns, undefined, {}), { theory: null, internal: {}, absent: false });
});
