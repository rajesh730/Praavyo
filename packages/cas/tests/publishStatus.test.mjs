import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gradeLine } from '../lib/report/publishStatus.js';

const row = (over) => ({ student: 's1', name: 'Hari', subject: 'mat', subjectEn: 'Mathematics', subjectNe: 'गणित', assessed: 0, outcomes: 4, ...over });
const line = (over) => gradeLine({ grade: 'Grade 2', exam: 'e1', published: 0, pending: 2, started: true, missing: [], needsCreditHours: [], ...over });

describe('where a grade stands before its results go out', () => {
  it('is ready when nothing is left to do', () => {
    assert.deepEqual(line(), {
      grade: 'Grade 2', exam: 'e1', state: 'READY', total: 2, published: 0, toPublish: 2, missingMarks: 0, subjects: [], needsCreditHours: [],
    });
  });

  it('names what stops it: marks first, then credit hours, then partly marked subjects', () => {
    const computer = [{ id: 'com', titleEn: 'Computer', titleNe: '' }];
    const partly = row({ assessed: 3 });
    assert.equal(line({ partly: true, missing: [row(), partly], needsCreditHours: computer }).state, 'MISSING');
    assert.equal(line({ partly: true, missing: [partly], needsCreditHours: computer }).state, 'CREDIT_HOURS');
    assert.equal(line({ partly: true, missing: [partly] }).state, 'PARTLY');
    // The internal exam has no "partly marked": every part needs a mark or NG.
    assert.equal(line({ missing: [partly] }).state, 'MISSING');
  });

  it('tells a grade nobody has marked from one with a few marks missing', () => {
    assert.equal(line({ started: false, missing: [row()] }).state, 'NOT_STARTED');
    assert.equal(line({ pending: 0 }).state, 'EMPTY');
  });

  it('stays published when a student joins later and has no mark yet', () => {
    assert.equal(line({ published: 40, pending: 0 }).state, 'PUBLISHED');
    const joined = line({ published: 40, pending: 1, started: false, missing: [row()] });
    assert.deepEqual([joined.state, joined.published, joined.total], ['PUBLISHED', 40, 41]);
    // Their marks are in: the grade has a card to publish again.
    assert.equal(line({ published: 40, pending: 1 }).state, 'READY');
  });

  it('groups the missing marks by subject, with a few names and who enters them', () => {
    const names = ['Hari', 'Sita', 'Ram', 'Gita'];
    const missing = [row({ subject: 'nep', subjectEn: 'Nepali', subjectNe: '' }), ...names.map((name, index) => row({ student: `s${index}`, name }))];
    const teachers = new Map([['mat', [{ id: 't1', name: 'Maya Rai' }]]]);
    const result = line({ missing, teachers });
    assert.equal(result.missingMarks, 5);
    assert.deepEqual(result.subjects, [
      { id: 'nep', titleEn: 'Nepali', titleNe: '', missing: 1, students: ['Hari'], teachers: [] },
      { id: 'mat', titleEn: 'Mathematics', titleNe: 'गणित', missing: 4, students: ['Hari', 'Sita', 'Ram'], teachers: [{ id: 't1', name: 'Maya Rai' }] },
    ]);
  });
});
