import CasThemeExam from '@pravyo/db/models/cas/CasThemeExam';

/**
 * Hold an exam's marks while a transaction saves or publishes them.
 *
 * Saving a mark and publishing a grade both write the exam's theme rows, so
 * the database lets only one of the two through at a time; the other starts
 * again and sees what the first one did. Only reading "is it published?" would
 * let a mark saved at that very moment miss the card.
 *
 * `scope` finds the CasThemeExam rows: one theme for a page of marks, a whole
 * grade's for publishing.
 */
export function holdMarks(scope, session) {
  return CasThemeExam.updateMany(scope, { $inc: { marksRevision: 1 } }, { session, timestamps: false });
}
