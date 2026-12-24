import test from 'node:test';
import assert from 'node:assert/strict';
import { cellText, draftChange, invalidCells, isNotAttempted, progressIn, setNotAttempted, typeCell, typingProblem } from '../lib/client/markCells.js';

const TH = { key: 'TH', part: 'theory', label: 'TH', fullMarks: 50 };
const PROJECT = { key: 'proj', part: 'internal', label: 'Project', fullMarks: 20 };
const TEST = { key: 'test', part: 'internal', label: 'Class test', fullMarks: 30 };
const written = { id: 'nep', titleEn: 'Nepali', columns: [TH, PROJECT, TEST] };
// Art has no written paper, only internal marks.
const practical = { id: 'art', titleEn: 'Art', columns: [PROJECT, TEST] };

const marked = { theory: 40, internal: { proj: 18, test: 25 }, absent: false };
const notAttempted = { theory: null, internal: { proj: 18 }, absent: true };
const shown = (subject, saved, typed) => subject.columns.map((column) => cellText(subject, saved, typed, column));

test('a blank is only "not entered", and a saved NG shows on the written paper only', () => {
  assert.deepEqual(shown(written, undefined, {}), ['', '', '']);
  assert.deepEqual(shown(written, marked, {}), ['40', '18', '25']);
  assert.deepEqual(shown(written, notAttempted, {}), ['NG', '18', '']);
});

test('typing NG on the written paper leaves the internal marks alone', () => {
  const typed = typeCell(written, marked, {}, TH, 'ng');
  assert.deepEqual(shown(written, marked, typed), ['ng', '18', '25']);
  assert.equal(isNotAttempted(written, marked, typed), true);
  assert.deepEqual(draftChange(written, typed), { absent: true });
});

test('AB, which teachers typed before, still means the student did not attempt it', () => {
  assert.deepEqual(draftChange(written, typeCell(written, marked, {}, TH, 'AB')), { absent: true });
});

test('a mark, or a cleared cell, takes NG off the written paper', () => {
  assert.deepEqual(draftChange(written, typeCell(written, notAttempted, {}, TH, '30')), { theory: 30, absent: false });
  assert.deepEqual(draftChange(written, typeCell(written, notAttempted, {}, TH, '')), { theory: null, absent: false });
});

test('internal marks typed beside an NG are saved and do not undo it', () => {
  const both = typeCell(written, undefined, typeCell(written, undefined, {}, TH, 'NG'), PROJECT, '15');
  assert.deepEqual(draftChange(written, both), { absent: true, internal: { proj: 15 } });
  const beside = typeCell(written, notAttempted, {}, TEST, '0');
  assert.deepEqual(draftChange(written, beside), { internal: { test: 0 } });
  assert.equal(isNotAttempted(written, notAttempted, beside), true);
});

test('without a written paper, NG covers every internal mark at once', () => {
  const saved = { theory: null, internal: { proj: 10, test: 20 }, absent: false };
  const typed = typeCell(practical, saved, { test: '22' }, PROJECT, 'NG');
  assert.deepEqual(shown(practical, saved, typed), ['NG', 'NG']);
  assert.deepEqual(draftChange(practical, typed), { absent: true });
  // A mark typed in one of them brings the others back.
  assert.deepEqual(shown(practical, saved, typeCell(practical, saved, typed, TEST, '21')), ['10', '21']);
});

test('without a written paper, a mark typed over a saved NG leaves the others blank', () => {
  const saved = { theory: null, internal: {}, absent: true };
  const typed = typeCell(practical, saved, {}, TEST, '12');
  assert.deepEqual(shown(practical, saved, typed), ['', '12']);
  assert.deepEqual(draftChange(practical, typed), { internal: { test: 12 }, absent: false });
  // Typing NG again is the saved mark sheet once more: nothing to save.
  assert.deepEqual(typeCell(practical, saved, typed, PROJECT, 'ng'), {});
});

test('typing the saved mark again leaves nothing to save', () => {
  assert.deepEqual(typeCell(written, marked, { TH: '41' }, TH, '40'), {});
  assert.deepEqual(typeCell(written, notAttempted, { TH: '' }, TH, 'NG'), {});
});

test('the NG button brings the saved marks back when it is switched off', () => {
  const on = setNotAttempted(written, marked, { TH: '41', proj: '17' }, true);
  assert.deepEqual(shown(written, marked, on), ['NG', '17', '25']);
  assert.deepEqual(setNotAttempted(written, marked, on, false), { proj: '17' });
  assert.deepEqual(shown(written, notAttempted, setNotAttempted(written, notAttempted, {}, false)), ['', '18', '']);
  const saved = { theory: null, internal: {}, absent: true };
  assert.deepEqual(shown(practical, saved, setNotAttempted(practical, saved, {}, false)), ['', '']);
});

test('only a mark within the full marks can be typed, and NG only on the exam itself', () => {
  for (const text of ['', '4', '49.5', '50', 'n', 'NG', 'ab']) assert.equal(typingProblem(written, TH, text), '', text);
  assert.equal(typingProblem(written, TH, '51'), 'high');
  assert.equal(typingProblem(written, TH, 'x'), 'text');
  assert.equal(typingProblem(written, PROJECT, 'NG'), 'text');
  assert.equal(typingProblem(practical, PROJECT, 'NG'), '');
  assert.deepEqual(invalidCells(written, { TH: '12.', proj: '20', test: 'AB' }), ['TH', 'test']);
});

test('counts what is still to enter in each step', () => {
  assert.deepEqual(progressIn(written, 'theory', undefined, {}), { entered: 0, total: 1 });
  assert.deepEqual(progressIn(written, 'theory', undefined, { TH: 'NG' }), { entered: 1, total: 1 });
  assert.deepEqual(progressIn(written, 'internal', marked, {}), { entered: 2, total: 2 });
  assert.deepEqual(progressIn(practical, 'internal', { internal: {}, absent: true }, {}), { entered: 2, total: 2 });
});

test('internal marks are not asked for beside an NG, but half of them are still missing', () => {
  assert.deepEqual(progressIn(written, 'internal', { theory: null, internal: {}, absent: true }, {}), { entered: 0, total: 0 });
  assert.deepEqual(progressIn(written, 'internal', notAttempted, {}), { entered: 1, total: 2 });
});
