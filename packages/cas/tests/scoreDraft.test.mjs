import test from 'node:test';
import assert from 'node:assert/strict';
import { changeScore, mayReassess, scoreRegular, scoreRemedial, scoresOf, statusOfLevel } from '../lib/client/scoreDraft.js';

const TODAY = '2026-12-24';
const blank = { revision: 0, regularDate: '', regularLevel: null, remedialDate: '', remedialLevel: null };
const scored = { revision: 1, regularDate: '2026-06-01', regularLevel: 2, remedialDate: '', remedialLevel: null };
const helped = { ...scored, revision: 2, remedialDate: '2026-06-10', remedialLevel: 3 };

test('a page starts with its saved scores, by outcome', () => {
  assert.deepEqual(scoresOf([{ outcome: 'a', titleEn: 'Counts' }, { outcome: 'b', ...helped, acceptedLevel: 3 }]), { a: blank, b: helped });
});

test('a new score is dated today, and a changed one keeps its date', () => {
  assert.deepEqual(scoreRegular(blank, 3, TODAY), { ...blank, regularLevel: 3, regularDate: TODAY });
  assert.deepEqual(scoreRegular(scored, 3, TODAY), { ...scored, regularLevel: 3 });
  assert.deepEqual(scoreRemedial(scored, 4, TODAY), { ...scored, remedialLevel: 4, remedialDate: TODAY });
  assert.deepEqual(scoreRemedial(helped, 4, TODAY), { ...helped, remedialLevel: 4 });
});

test('clearing a score clears its date, and the first score takes the extra support with it', () => {
  assert.deepEqual(scoreRegular(helped, null, TODAY), { ...blank, revision: 2 });
  assert.deepEqual(scoreRemedial(helped, null, TODAY), { ...scored, revision: 2 });
});

test('a score of 4 has no extra support', () => {
  assert.deepEqual(scoreRegular(helped, 4, TODAY), { ...scored, revision: 2, regularLevel: 4 });
  assert.deepEqual([[blank, null], [scored, 2], [{ ...scored, regularLevel: 3 }, 3], [{ ...scored, regularLevel: 4 }, 4], [helped, 4]]
    .map(([score, accepted]) => mayReassess(score, accepted)), [false, true, true, false, false]);
});

test('only what is changed changes', () => {
  assert.deepEqual(changeScore(helped, { regularDate: '2026-06-02' }), { ...helped, regularDate: '2026-06-02' });
  assert.deepEqual(changeScore({ text: 'Good', revision: 3 }, { text: 'Better' }), { text: 'Better', revision: 3 });
});

test('a level is coloured by whether it needs support', () => {
  assert.deepEqual([null, 1, 2, 3, 4].map(statusOfLevel), ['', 'needs', 'needs', 'support', 'ok']);
});
