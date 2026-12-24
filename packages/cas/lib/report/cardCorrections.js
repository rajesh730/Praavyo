import Student from '@pravyo/db/models/Student';
import ResultCorrection from '@pravyo/db/models/cas/ResultCorrection';
import { todayBsNumeric } from '@pravyo/core/nepaliDate';
import { assert } from '../http/casAccess.js';
import { lineFacts } from './resultAlerts.js';

/**
 * Correcting ONE student's published card (owner, 2026-12-23): the school
 * changes that student's marks, with a reason, while every other card stays
 * out. This is the only way past "published marks are locked".
 *
 * CAS (casCorrectionService) and the Internal Exam (internalCorrection) each
 * save their own marks; what they share is here. The marks, the card and the
 * history are written in one transaction. Every correction writes the card, so
 * two people can never correct it at once, nor bring back one being unpublished.
 */

/** The card's student, who must still be at this school: a leaver's record is read-only. */
export async function studentOnCard(actor, card, session = null) {
  const student = await Student.findOne({
    _id: card.student, school: actor.school, status: 'ACTIVE', isDeleted: { $ne: true },
  }).select('name rollNumber').session(session).lean();
  const name = student?.name || card.snapshot?.student?.name || 'This student';
  assert(student, `${name} is no longer at the school, so this card can't be changed.`, 409);
  return { id: String(card.student), name, rollNumber: card.snapshot?.student?.rollNumber || student.rollNumber || '' };
}

/** A card's corrections, newest first. */
export async function correctionsOf(card) {
  const rows = await ResultCorrection.find({ report: card._id }).sort({ createdAt: -1, _id: -1 }).lean();
  return rows.map((row) => ({
    id: String(row._id),
    at: row.createdAt,
    byName: row.byName || '',
    reason: row.reason,
    changes: row.changes.map(({ subject, ...change }) => ({ ...change, subject: String(subject) })),
    gpa: row.gpa,
  }));
}

/** Stops a correction of a card somebody else has corrected since the screen opened it. */
export async function assertNothingNewer(card, seen, session) {
  const now = await ResultCorrection.countDocuments({ report: card._id }).session(session);
  assert(now === seen, 'This card was corrected while you were working. Reload before saving.', 409);
}

const printed = (line) => ({ grade: line.grade ?? null, obtained: line.obtained ?? null, fullMarks: line.fullMarks ?? null });
const sameFacts = (a, b) => JSON.stringify(lineFacts(a)) === JSON.stringify(lineFacts(b));

/**
 * Put corrected subject lines on a card and keep the history. `lines` holds the
 * rebuilt line and its subject by the line's place on the card, `totalsOf` works
 * out everything below the subjects. The other subjects stay as printed, and a
 * corrected one keeps its printed name.
 */
export async function saveCorrection(Model, actor, { kind, card, lines, totalsOf, reason }, session) {
  // A card issued before 2026-12-23 carried a letter beside its GPA; a corrected one doesn't.
  const { overallGrade: _grade, overallRemarkEn: _en, overallRemarkNe: _ne, ...kept } = card.snapshot;
  const changes = [];
  const subjects = card.snapshot.subjects.map((before, index) => {
    const corrected = lines.get(index);
    if (!corrected || sameFacts(before, corrected.line)) return before;
    changes.push({
      subject: String(corrected.subject), titleEn: before.titleEn || '', titleNe: before.titleNe || '',
      from: printed(before), to: printed(corrected.line),
    });
    return { ...corrected.line, titleEn: before.titleEn, titleNe: before.titleNe };
  });
  assert(changes.length, 'These marks are the same as the card.', 409);

  const snapshot = { ...kept, subjects, ...totalsOf(subjects), correctedOn: todayBsNumeric() };
  const gpa = { from: card.snapshot.gpa ?? null, to: snapshot.gpa ?? null };
  const { matchedCount } = await Model.updateOne(
    { _id: card._id, school: actor.school, status: 'PUBLISHED' }, { $set: { snapshot } }, { session },
  );
  assert(matchedCount, 'This card is no longer published.', 409);
  await ResultCorrection.create([{
    school: actor.school, academicYear: card.academicYear, kind, exam: card.exam, report: card._id,
    grade: card.grade, student: card.student, reason, changes, gpa, by: actor.id, byName: actor.name || '',
  }], { session });
  return { card: { ...card, snapshot }, changes, gpa, correctedOn: snapshot.correctedOn };
}
