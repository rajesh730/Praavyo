import { subjectLine } from '@pravyo/core/internalExamResult';
import { entryAfter } from '@pravyo/core/internalMarkScheme';
import { draftChange, invalidCells, progressIn } from './markCells.js';
import { scoresOf } from './scoreDraft.js';
import { summariseRows } from './sheetTotals.js';

/**
 * Correcting one student's published card, for CAS and for the Internal Exam:
 * what the screen loads, keeps and sends. A subject's draft starts as its saved
 * marks; `review` says what the draft changes on the card, or null when it
 * changes nothing:
 *
 *   { id, titleEn, titleNe, from, to, missing, invalid, send }
 *
 * `missing` marks are still to be entered and `invalid` ones can't be saved.
 * The figures come from the functions the server uses, and it works them out
 * again when saving.
 */
const NG = { grade: 'NG', obtained: null };
/** The shortest reason the server accepts. */
const REASON_MIN = 3;

const kind = (path, key, rules) => ({
  load: (report) => `${path}?${new URLSearchParams({ report })}`,
  /** The request that saves, ready for run(). `corrections` is how many the screen had seen. */
  save: (report, { reviews, reason, corrections }) => [path, {
    method: 'POST', body: { report, reason, corrections, [key]: reviews.map(({ send }) => send) },
  }],
  ...rules,
});

const reviewed = ({ id, titleEn, titleNe, grade, obtained }, { to, send, missing = 0, invalid = 0 }) => ({
  id, titleEn, titleNe, from: { grade, obtained }, to: { grade: to.grade, obtained: to.obtained }, missing, invalid, send: { subject: id, ...send },
});

const rowsOf = (subject) => subject.pages.flatMap((page) => page.rows);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const CORRECTION_KINDS = {
  CAS: kind('/api/cas/results/correct', 'subjects', {
    start: (subject) => ({ notAttempted: subject.notAttempted, scores: scoresOf(rowsOf(subject)) }),
    review(subject, { notAttempted, scores }) {
      if (notAttempted) return subject.notAttempted ? null : reviewed(subject, { to: NG, send: { notAttempted: true } });
      const rows = rowsOf(subject);
      const saved = scoresOf(rows);
      const pages = subject.pages.map((page) => ({
        themeKey: page.themeKey,
        rows: page.rows.filter(({ outcome }) => !same(scores[outcome], saved[outcome])).map(({ outcome }) => ({ outcome, ...scores[outcome] })),
      })).filter((page) => page.rows.length);
      if (!pages.length && !subject.notAttempted) return null;
      const totals = summariseRows(rows, scores);
      // A blank the card already had may stay, as long as the subject keeps a score.
      const before = rows.filter((row) => row.acceptedLevel != null).length;
      const mayStay = before && totals.assessedCount ? rows.length - before : 0;
      const missing = rows.length - totals.assessedCount - mayStay;
      return reviewed(subject, { to: totals, send: { pages }, missing: Math.max(totals.assessedCount ? 0 : 1, missing) });
    },
  }),

  // Its draft is the text typed so far, by mark column; see markCells.
  INTERNAL: kind('/api/cas/internal-exams/correct', 'entries', {
    start: () => ({}),
    review(subject, typed) {
      if (!Object.keys(typed).length) return null;
      const send = draftChange(subject, typed);
      const line = subjectLine(subject, entryAfter(subject.columns, subject.entry, send));
      const parts = ['theory', 'internal'].map((part) => progressIn(subject, part, subject.entry, typed));
      return reviewed(subject, {
        to: line, send,
        missing: line.entered ? 0 : parts.reduce((sum, { entered, total }) => sum + total - entered, 0),
        invalid: invalidCells(subject, typed).length,
      });
    },
  }),
};

export const subjectName = ({ titleEn, titleNe }, t) => t(titleEn, titleNe) || titleEn || titleNe;

/** The next thing to do before a correction can be saved, or '' when it can. */
export function stillNeeded({ reviews, reason }, t) {
  if (!reviews.length) return t('Choose a subject and change its marks.', 'विषय छानेर अङ्क बदल्नुहोस्।');
  const wrong = reviews.find(({ invalid }) => invalid);
  if (wrong) return t(`Check the red mark in ${subjectName(wrong, t)}.`, `${subjectName(wrong, t)} को रातो अङ्क जाँच्नुहोस्।`);
  const open = reviews.find(({ missing }) => missing);
  if (open) {
    const name = subjectName(open, t);
    return t(`${name} still needs ${open.missing} mark${open.missing === 1 ? '' : 's'}.`, `${name} मा अझै ${open.missing} अङ्क बाँकी छ।`);
  }
  return reason.trim().length < REASON_MIN ? t('Write the reason.', 'कारण लेख्नुहोस्।') : '';
}

/** "Mathematics: NG → A", or the marks when the grade stays the same. */
export function changeText({ titleEn, titleNe, from, to }, t) {
  const name = subjectName({ titleEn, titleNe }, t);
  if (from.grade !== to.grade) return `${name}: ${from.grade ?? '-'} → ${to.grade ?? '-'}`;
  return `${name}: ${to.grade ?? '-'}${from.obtained === to.obtained ? '' : ` (${from.obtained ?? '-'} → ${to.obtained ?? '-'} ${t('marks', 'अङ्क')})`}`;
}
