import { createHash } from 'node:crypto';
import ParentStudentLink from '@pravyo/db/models/ParentStudentLink';
import UserNotification from '@pravyo/db/models/UserNotification';
import { createParentNotificationsForTargets } from '@pravyo/platform/parentNotifications';
import { sendAccountPush } from '@pravyo/platform/webPush';

/**
 * Telling families about a result: CAS and Internal Exam cards alike.
 *
 * Each family hears of a result once. Unpublishing puts its alerts away with a
 * fingerprint of the card; publishing the same result again brings them back
 * without ringing anyone, and a changed result tells only that family.
 *
 * An alert never says a mark or a grade: it shows on a lock screen.
 */

const part = (row) => (row ? [row.obtained ?? null, row.grade ?? null, (row.fields || []).map((field) => [field.name, field.obtained ?? null])] : null);

/** What one subject line says: its grade, credit hours and marks. */
export const lineFacts = (line) => [
  line.grade ?? null, line.gradePoint ?? null, line.creditHours ?? null, line.obtained ?? null, line.fullMarks ?? null,
  (line.outcomes || []).map((outcome) => [outcome.code, outcome.acceptedLevel ?? null]),
  part(line.theory), part(line.internal),
];

/** A fingerprint of what a card says: marks, grades, GPA, attendance and activities. Names, dates and wording don't count. */
export function resultDigest(snapshot = {}) {
  const subjects = (snapshot.subjects || [])
    .map((line) => [String(line.subjectId || line.id || line.subjectCode || ''), ...lineFacts(line)])
    .sort((a, b) => a[0].localeCompare(b[0]));
  const attendance = snapshot.attendance || {};
  const facts = [
    subjects,
    snapshot.gpa ?? null,
    [attendance.workingDays ?? null, attendance.presentDays ?? null],
    (snapshot.activities || []).map((row) => [row.name ?? null, row.obtained ?? row.marks ?? null]),
    Object.entries(snapshot.extraActivities || {}).filter(([, value]) => value).sort(([a], [b]) => a.localeCompare(b)),
  ];
  return createHash('sha1').update(JSON.stringify(facts)).digest('hex');
}

/** The alerts of cards being taken down leave every bell, and remember what the card said. */
export async function putAwayAlerts(cards, exam, session) {
  if (!cards.length) return;
  await UserNotification.bulkWrite(cards.map((card) => ({
    updateMany: {
      filter: { entityId: String(card._id), category: 'RESULT', isDeleted: { $ne: true } },
      update: { $set: { isDeleted: true, 'metadata.result': { exam: String(exam), digest: resultDigest(card.snapshot) } } },
    },
  })), { session });
}

/**
 * Which of these students were told of a card of this exam that was since
 * taken down: student id → { card, digest }. A new card reuses that card's id,
 * so an alert still lying on a phone opens it.
 */
export async function cardsAlertedBefore({ exam, students }, session) {
  const rows = await UserNotification.find({
    targetRole: 'STUDENT', recipientStudent: { $in: students }, category: 'RESULT',
    isDeleted: true, 'metadata.result.exam': String(exam),
  }).select('recipientStudent entityId metadata').sort({ publishedAt: 1 }).session(session).lean();
  return new Map(rows.map((row) => [String(row.recipientStudent), { card: row.entityId, digest: row.metadata.result.digest }]));
}

/** Student id → the parents who may see that student's results. */
async function guardiansOf(cards) {
  const links = await ParentStudentLink.find({
    student: { $in: cards.map((card) => card.student) }, status: 'ACTIVE', canViewPortfolio: true,
  }).select('parent student').lean();
  const byStudent = new Map();
  for (const link of links) {
    const key = String(link.student);
    byStudent.set(key, [...(byStudent.get(key) || []), String(link.parent)]);
  }
  return byStudent;
}

const putAway = (cards) => ({ entityId: { $in: cards.map((card) => String(card._id)) }, category: 'RESULT', isDeleted: true });

/** The same result is back, so its alerts are too. Returns the `student:parent` pairs that have one. */
async function bringBack(cards, guardians) {
  if (!cards.length) return new Set();
  const rows = await UserNotification.find(putAway(cards)).select('targetRole recipientParent recipientStudent').lean();
  const kept = rows.filter((row) => row.targetRole === 'STUDENT'
    || guardians.get(String(row.recipientStudent))?.includes(String(row.recipientParent)));
  await UserNotification.updateMany(
    { _id: { $in: kept.map((row) => row._id) } },
    { $set: { isDeleted: false }, $unset: { 'metadata.result': 1 } },
  );
  return new Set(kept.map((row) => `${row.recipientStudent}:${row.recipientParent}`));
}

const PARENT_WORDS = {
  published: { title: 'Student result published', body: (what) => `${what} is available under Student Result.` },
  corrected: { title: 'Student result corrected', body: (what) => `${what} is corrected. Open Student Result to see it.` },
};
const STUDENT_WORDS = {
  published: { title: 'Your result is published', body: (exam) => `Your ${exam} result is available under My Result.` },
  corrected: { title: 'Your result is corrected', body: (exam) => `Your ${exam} result is corrected. Open My Result to see it.` },
};

/**
 * Tell each family and student about their card. `alerted` is what
 * `cardsAlertedBefore` found when the cards were made; `corrected` is a card
 * the school corrected while it stayed published.
 *
 * Call it only after the cards are saved. The cards are out either way, so a
 * failure here is logged and never thrown.
 */
export async function announceResults({ cards, alerted = new Map(), corrected = false }) {
  if (!cards.length) return;
  try {
    const guardians = await guardiansOf(cards);
    const news = [];
    const same = [];
    const changed = [];
    for (const card of cards) {
      const before = alerted.get(String(card.student));
      if (corrected || (before && before.digest !== resultDigest(card.snapshot))) changed.push(card);
      else if (before) same.push(card);
      else news.push(card);
    }

    const back = await bringBack(same, guardians);
    if (changed.length && !corrected) await UserNotification.deleteMany(putAway(changed));

    const stamp = Date.now();
    const targets = [];
    const tell = (card, kind, parents) => {
      const { student = {}, examTitle } = card.snapshot || {};
      const what = `${student.name || 'Your child'}'s ${student.grade ? `${student.grade} ` : ''}${examTitle || 'result'}`;
      for (const parentId of parents) {
        targets.push({
          parentId, studentId: String(card.student),
          title: PARENT_WORDS[kind].title, body: PARENT_WORDS[kind].body(what),
          actionUrl: `/parent/learning/cas/${card._id}`,
          entityId: String(card._id),
          dedupeKey: kind === 'corrected' ? `result:${card._id}:${stamp}` : `result:${card._id}`,
        });
      }
    };
    const parentsOf = (card) => guardians.get(String(card.student)) || [];
    news.forEach((card) => tell(card, 'published', parentsOf(card)));
    changed.forEach((card) => tell(card, 'corrected', parentsOf(card)));
    // A parent linked, or let in, while the result was down has no alert yet.
    same.forEach((card) => tell(card, 'published', parentsOf(card).filter((parent) => !back.has(`${card.student}:${parent}`))));
    await createParentNotificationsForTargets({ type: 'RESULT', targets });

    const own = new Map([...news.map((card) => [card, 'published']), ...changed.map((card) => [card, 'corrected'])]
      .map(([card, kind]) => [String(card.student), {
        card,
        title: STUDENT_WORDS[kind].title,
        body: STUDENT_WORDS[kind].body(card.snapshot?.examTitle || 'exam'),
        href: `/student/learning/cas/${card._id}`,
      }]));
    if (own.size) {
      const rows = await UserNotification.insertMany([...own.values()].map(({ card, title, body, href }) => ({
        targetRole: 'STUDENT', recipientStudent: card.student, school: card.school, category: 'RESULT',
        title, message: body, href, entityId: String(card._id), publishedAt: new Date(),
      })));
      const alertOf = new Map(rows.map((row) => [String(row.recipientStudent), String(row._id)]));
      await sendAccountPush({ role: 'STUDENT', accountIds: [...own.keys()] }, (student) => {
        const { card, title, body, href } = own.get(student);
        return { notificationId: alertOf.get(student), title, body, href, schoolId: String(card.school) };
      });
    }
  } catch (error) {
    console.error('[cas] results are published but an alert failed', error);
  }
}
