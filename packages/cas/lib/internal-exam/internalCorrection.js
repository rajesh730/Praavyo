import mongoose from 'mongoose';
import { z } from 'zod';
import InternalExamMark from '@pravyo/db/models/cas/InternalExamMark';
import InternalExamReport from '@pravyo/db/models/cas/InternalExamReport';
import { examTotals, subjectLine } from '@pravyo/core/internalExamResult';
import { cleanStructure, entryColumns, entryFromRow, totalFullMarks } from '@pravyo/core/internalMarkScheme';
import { assert, requireSchoolAdmin } from '../http/casAccess.js';
import { correctionInput, correctionQuery } from '../validation/casValidation.js';
import { assertNothingNewer, correctionsOf, saveCorrection, studentOnCard } from '../report/cardCorrections.js';
import { announceResults } from '../report/resultAlerts.js';
import { markEntryInput, markOperations, ready } from './internalExamService.js';

/**
 * Correcting one student's published internal exam card; see cardCorrections.
 * The marks are saved the way the mark list saves them (markOperations), then
 * the corrected subjects are worked out again. The full marks and the credit
 * hours are the printed ones, so the card still compares with its grade.
 */

const internalCorrectionInput = correctionInput.extend({
  entries: z.array(markEntryInput.omit({ student: true, marks: true })).min(1, 'Choose the subject to correct').max(40),
}).strict();

async function publishedCard(actor, report, session = null) {
  const card = await InternalExamReport.findOne({ _id: report, school: actor.school, status: 'PUBLISHED' }).session(session).lean();
  assert(card, 'This card is not published.', 404);
  return card;
}

/** The card's subjects, each with the marks structure its printed line used. */
const printedSubjects = (card) => card.snapshot.subjects.map((line) => {
  const structure = cleanStructure({
    theoryFullMarks: line.theory?.fullMarks || 0,
    internalFullMarks: line.internal?.fullMarks || 0,
    fields: (line.internal?.fields || []).map(({ id, name, fullMarks }) => ({ id, name, fullMarks })),
  });
  return {
    id: String(line.id), code: line.code || '', titleEn: line.titleEn || '', titleNe: line.titleNe || '',
    creditHours: line.creditHours ?? null, countsInGpa: line.countsInGpa !== false,
    fullMarks: totalFullMarks(structure), structure, columns: entryColumns(structure),
  };
});

/** Subject id → the student's marks as they stand. */
async function marksBehind(card, session = null) {
  const rows = await InternalExamMark.find({ school: card.school, exam: card.exam, student: card.student })
    .select('subject marks theory internal absent').session(session).lean();
  return new Map(rows.map((row) => [String(row.subject), entryFromRow(row)]));
}

/** One published card, ready to correct: its subjects with the marks behind them, and its earlier corrections. */
export async function loadInternalCorrection(actor, input) {
  requireSchoolAdmin(actor);
  const { report } = correctionQuery.parse(input);
  await ready();
  const card = await publishedCard(actor, report);
  const [student, corrections, marks] = await Promise.all([studentOnCard(actor, card), correctionsOf(card), marksBehind(card)]);
  return {
    report: String(card._id), kind: 'INTERNAL', grade: card.grade, student, corrections,
    year: { id: String(card.academicYear) },
    exam: { id: String(card.exam), name: card.snapshot.examTitle || '' },
    subjects: printedSubjects(card).map((subject, index) => {
      const line = card.snapshot.subjects[index];
      return {
        id: subject.id, code: subject.code, titleEn: subject.titleEn, titleNe: subject.titleNe,
        grade: line.grade ?? null, obtained: line.obtained ?? null, fullMarks: subject.fullMarks,
        notAttempted: Boolean(line.notAttempted ?? line.absent),
        structure: subject.structure, columns: subject.columns,
        entry: marks.get(subject.id) || { theory: null, internal: {}, absent: false },
      };
    }),
  };
}

/** The part of a card below its subjects. A card from before 2026-12-23 calls "didn't attempt" absent. */
function cardTotals(lines) {
  const { split, fullMarks, obtained, percent, gpa } = examTotals(
    lines.map((line) => ({ ...line, notAttempted: line.notAttempted ?? Boolean(line.absent) })),
  );
  return { split, fullMarks, obtained, percent, gpa };
}

/**
 * Correct one student's card: save the marks, work those subjects out again and
 * put them on the same card, which stays published. Only that family is told.
 */
export async function correctInternalCard(actor, input) {
  requireSchoolAdmin(actor);
  const data = internalCorrectionInput.parse(input);
  await ready();

  const { card, ...correction } = await mongoose.connection.transaction(async (session) => {
    const before = await publishedCard(actor, data.report, session);
    await assertNothingNewer(before, data.corrections, session);
    const student = await studentOnCard(actor, before, session);
    const subjects = printedSubjects(before);
    const operations = await markOperations(actor, {
      exam: { _id: before.exam },
      sheet: { subjects, students: [{ ...student, takes: subjects.map((subject) => subject.id) }] },
      access: { editSubjects: null },
      entries: data.entries.map((entry) => ({ ...entry, student: student.id })),
    }, session);
    if (operations.length) await InternalExamMark.bulkWrite(operations, { ordered: true, session });

    const marks = await marksBehind(before, session);
    const lines = new Map(data.entries.map((entry) => {
      const index = subjects.findIndex((subject) => subject.id === entry.subject);
      const line = subjectLine(subjects[index], marks.get(entry.subject));
      assert(line.entered, `${line.titleEn || line.titleNe} still has a mark missing. Enter every mark, or choose "Didn't attempt".`, 409);
      return [index, { subject: entry.subject, line }];
    }));
    return saveCorrection(InternalExamReport, actor, { kind: 'INTERNAL', card: before, lines, totalsOf: cardTotals, reason: data.reason }, session);
  });

  await announceResults({ cards: [card], corrected: true });
  return {
    report: String(card._id), grade: card.grade, student: String(card.student), exam: String(card.exam), ...correction,
  };
}
