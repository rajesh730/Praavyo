import mongoose from 'mongoose';
import connectDB from '@pravyo/db';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import CasLearningOutcome from '@pravyo/db/models/cas/CasLearningOutcome';
import CasAssessment from '@pravyo/db/models/cas/CasAssessment';
import CasReport from '@pravyo/db/models/cas/CasReport';
import { kathmanduToday } from '@pravyo/core/casDates';
import { EXAMINED_FILTER } from '@pravyo/core/subjectScope';
import { assert, requireSchoolAdmin } from '../http/casAccess.js';
import ensureCasIndexes from '../shared/casIndexes.js';
import { loadAcademicYear } from '../shared/casContext.js';
import { casCorrectionInput, correctionQuery, sheetInput } from '../validation/casValidation.js';
import {
  groupThemes, replaceMarksWithNotAttempted, savePage, serializeAssessmentRow, themeIdentity,
} from '../assessment/casSheetService.js';
import { notAttemptedByStudent } from '../assessment/casNotAttempted.js';
import { attemptsByOutcomeOf, cardTotals, computeResult } from './casReportService.js';
import { assertNothingNewer, correctionsOf, saveCorrection, studentOnCard } from './cardCorrections.js';
import { announceResults } from './resultAlerts.js';

/**
 * Correcting one student's published CAS card; see cardCorrections. The scores
 * are saved the way a book page is (savePage), then the corrected subjects are
 * worked out again from them.
 */

/** A published card of one exam. A whole-year card from before exams existed has no exam to correct. */
async function publishedCard(actor, report, session = null) {
  const card = await CasReport.findOne({
    _id: report, school: actor.school, status: 'PUBLISHED', exam: { $ne: null }, resultMode: { $ne: 'MERGED' },
  }).session(session).lean();
  assert(card, 'This card is not published.', 404);
  assert(
    !card.includePrevious && !(card.snapshot.selectedThemes || []).some((theme) => String(theme.sourceExam) !== String(card.exam)),
    'This card joins the marks of more than one exam, so it can only be changed by unpublishing it.',
    409,
  );
  return card;
}

const marksScope = (actor, card) => ({
  school: actor.school, academicYear: card.academicYear, exam: card.exam, grade: card.grade, student: card.student,
});

/**
 * The card's subjects that can still be corrected: each printed line, its
 * subject, and the outcomes it printed. A correction changes marks, never what
 * the exam covers, so an outcome the school added since is not asked for and a
 * removed one keeps the score it has.
 */
async function printedSubjects(actor, card, session = null) {
  const subjects = await CasSubject.find({ school: actor.school, grade: card.grade, status: 'ACTIVE', ...EXAMINED_FILTER })
    .session(session).lean();
  const outcomes = await CasLearningOutcome.find({ school: actor.school, subject: { $in: subjects.map((row) => row._id) } })
    .sort({ sequence: 1, _id: 1 }).session(session).lean();
  return card.snapshot.subjects.flatMap((line, index) => {
    // Cards from before 2026-12-23 name a subject by its code only.
    const subject = subjects.find((row) => (line.subjectId ? String(row._id) === String(line.subjectId) : row.code === line.subjectCode));
    if (!subject || !line.outcomes?.length) return [];
    const printed = new Set(line.outcomes.map((row) => row.code));
    return [{
      index, line, subject,
      outcomes: outcomes.filter((row) => String(row.subject) === String(subject._id) && printed.has(row.code)),
    }];
  });
}

/** Some of a subject's outcomes in their themes, in book order. */
const inThemes = (subject, outcomes) => groupThemes(outcomes, subject)
  .filter((theme) => theme.outcomeCount > 0)
  .map((theme) => ({ ...theme, sent: true, outcomes: outcomes.filter((row) => themeIdentity(row) === theme.key) }));

/** One published card, ready to correct: its subjects with the marks behind them, and its earlier corrections. */
export async function loadCasCorrection(actor, input) {
  requireSchoolAdmin(actor);
  const { report } = correctionQuery.parse(input);
  await connectDB();
  const card = await publishedCard(actor, report);
  const [student, year, corrections, subjects, marks] = await Promise.all([
    studentOnCard(actor, card),
    loadAcademicYear(actor, card.academicYear),
    correctionsOf(card),
    printedSubjects(actor, card),
    CasAssessment.find(marksScope(actor, card)).lean(),
  ]);
  const byOutcome = new Map(marks.map((row) => [String(row.outcome), row]));
  return {
    report: String(card._id), kind: 'CAS', grade: card.grade, student, year, corrections, today: kathmanduToday(),
    exam: { id: String(card.exam), name: card.snapshot.examTitle || '' },
    subjects: subjects.map(({ line, subject, outcomes }) => ({
      id: String(subject._id), code: subject.code, titleEn: line.titleEn || '', titleNe: line.titleNe || '',
      grade: line.grade ?? null, obtained: line.obtained ?? null, fullMarks: line.fullMarks ?? null,
      notAttempted: Boolean(line.notAttempted),
      pages: inThemes(subject, outcomes.filter((row) => row.status === 'ACTIVE')).map((theme) => ({
        themeKey: theme.key, titleEn: theme.titleEn || '', titleNe: theme.titleNe || '',
        rows: theme.outcomes.map((outcome, index) => serializeAssessmentRow(outcome, index, byOutcome.get(String(outcome._id)))),
      })),
    })),
  };
}

/** A corrected subject has every score, or "Didn't attempt". Blanks the card already had may stay. */
function assertScored(before, after) {
  if (after.notAttempted) return;
  const accepted = before.assessedCount ? before.outcomeCount - before.assessedCount : 0;
  // No score at all is never a grade, even when the school removed the outcomes since.
  const needed = after.assessedCount ? after.outcomeCount - after.assessedCount - accepted : Math.max(1, after.outcomeCount);
  assert(needed <= 0,
    `${before.titleEn || before.titleNe} still needs ${needed} ${needed === 1 ? 'score' : 'scores'}. Enter every score, or choose "Didn't attempt".`, 409);
}

/**
 * Correct one student's card: save the new scores, work those subjects out
 * again and put them on the same card, which stays published. Only that family
 * is told. The credit hours stay the printed ones, so the card still compares
 * with the rest of the grade.
 */
export async function correctCasCard(actor, input) {
  requireSchoolAdmin(actor);
  const data = casCorrectionInput.parse(input);
  await connectDB();
  await ensureCasIndexes();
  const year = await loadAcademicYear(actor, (await publishedCard(actor, data.report)).academicYear);

  const { card, ...correction } = await mongoose.connection.transaction(async (session) => {
    const before = await publishedCard(actor, data.report, session);
    await assertNothingNewer(before, data.corrections, session);
    await studentOnCard(actor, before, session);
    const onCard = await printedSubjects(actor, before, session);
    const scope = marksScope(actor, before);
    const corrected = data.subjects.map((wanted) => {
      const found = onCard.find(({ subject }) => String(subject._id) === wanted.subject.toLowerCase());
      assert(found, 'This subject is not on the card.', 404);
      const printed = new Set(found.outcomes.map((row) => String(row._id)));
      assert(wanted.pages.every((page) => page.rows.every((row) => printed.has(row.outcome.toLowerCase()))), 'This outcome is not on the card.', 409);
      return { ...found, wanted };
    });

    for (const { subject, wanted } of corrected) {
      if (wanted.notAttempted) await replaceMarksWithNotAttempted(actor, { ...scope, subject: subject._id }, session);
      else {
        for (const page of wanted.pages) {
          const sheet = sheetInput.parse({
            ...page, academicYear: year.id, exam: String(before.exam), grade: before.grade, subject: wanted.subject, student: String(before.student),
          });
          await savePage(actor, { data: sheet, year, exam: { _id: before.exam }, correcting: true }, session);
        }
      }
    }

    const marks = await CasAssessment.find({ ...scope, subject: { $in: corrected.map(({ subject }) => subject._id) } }).session(session).lean();
    const missed = await notAttemptedByStudent({ ...scope, students: [before.student] }, session);
    const attempts = attemptsByOutcomeOf(marks);
    const result = computeResult(corrected.map(({ line, subject, outcomes }) => ({
      subject: { ...subject, creditHours: line.creditHours ?? null, countsInGpa: line.countsInGpa !== false },
      themes: inThemes(subject, outcomes.filter((row) => row.status === 'ACTIVE' || attempts[String(row._id)]?.length)),
    })), attempts, 'EXAM', missed.get(String(before.student)));
    const lines = new Map(corrected.map(({ index, line, subject }, place) => {
      assertScored(line, result.subjects[place]);
      return [index, { subject: subject._id, line: result.subjects[place] }];
    }));
    return saveCorrection(CasReport, actor, { kind: 'CAS', card: before, lines, totalsOf: cardTotals, reason: data.reason }, session);
  });

  await announceResults({ cards: [card], corrected: true });
  return {
    report: String(card._id), grade: card.grade, student: String(card.student), exam: String(card.exam), ...correction,
  };
}
