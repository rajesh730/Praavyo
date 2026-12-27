import { hidePhones } from "@/lib/writing/hidePhones";
import { publicStudentHref } from "@/lib/public/publicStudent";
import { publicWriting } from "@/lib/public/publicWritings";
import { addDays, lastSpans } from "@/lib/shared/periods";
import { nepalDay } from "@/lib/shared/nepalTime";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import "@/models/Student";
import "@/models/User";

/**
 * Star Students on the home page (owner, 2026-12-26). Every student is the
 * same: one list, one winner and the same points, with or without a school on
 * Praavyo. Nothing is stored: the same writing always gives the same winners,
 * worked out week by week (Sunday to Saturday, Nepal days) since the first one.
 */
export const FIRST_WEEK = "2026-12-20";
const WAIT_WEEKS = 8;
const COUNTED = 2;
const SHOWN = 3;
const POINTS = { piece: 10, wroteBefore: 10, first: 5 };

const weekOf = (day) => addDays(day, -new Date(`${day}T12:00:00`).getDay());

/** Each student's writing by week: `{ studentId, first, weeks: Map(week -> pieces, oldest first) }`. */
function writersOf(pieces) {
  const writers = new Map();
  for (const piece of [...pieces].sort((a, b) => a.when - b.when)) {
    const week = weekOf(nepalDay(piece.when));
    const writer = writers.get(piece.studentId) || { studentId: piece.studentId, first: piece, firstWeek: week, weeks: new Map() };
    writer.weeks.set(week, [...(writer.weeks.get(week) || []), piece]);
    writers.set(piece.studentId, writer);
  }
  return [...writers.values()];
}

/** A writer's points for one week. */
function pointsIn(writer, week) {
  const wroteBefore = [1, 2, 3].some((ago) => writer.weeks.has(addDays(week, -7 * ago)));
  return Math.min(writer.weeks.get(week).length, COUNTED) * POINTS.piece
    + (wroteBefore ? POINTS.wroteBefore : 0)
    + (writer.firstWeek === week ? POINTS.first : 0);
}

/** The writer of one week. `won`: student -> the week of their last win. */
function winnerOf(writers, week, won) {
  const waiting = ({ studentId }) => won.has(studentId) && addDays(won.get(studentId), 7 * WAIT_WEEKS) >= week;
  return writers
    .filter((writer) => writer.weeks.has(week) && !waiting(writer))
    .map((writer) => ({ writer, points: pointsIn(writer, week), wonBefore: won.has(writer.studentId) ? 1 : 0, since: writer.weeks.get(week)[0].when }))
    .sort((a, b) => b.points - a.points || a.wonBefore - b.wonBefore || a.since - b.since || a.writer.studentId.localeCompare(b.writer.studentId))[0]?.writer || null;
}

/**
 * Who stands in Star Students now. A piece is `{ studentId, when, hidden, ... }`.
 * The winner is of the last full week. Without one, the latest writers are
 * shown and called that. No student stands there twice.
 */
export function chooseStars(pieces, now = new Date()) {
  const [lastWeek] = lastSpans("week", "AD", 2, now);
  const past = pieces.filter(({ when }) => when <= now);
  const everyone = writersOf(past);
  const shown = writersOf(past.filter(({ hidden }) => !hidden));

  // A hidden student keeps an earlier win, so hiding one does not change another's turn.
  const won = new Map();
  for (let week = FIRST_WEEK; week < lastWeek.start; week = addDays(week, 7)) {
    const writer = winnerOf(everyone, week, won);
    if (writer) won.set(writer.studentId, week);
  }
  const best = lastWeek.start >= FIRST_WEEK ? winnerOf(shown, lastWeek.start, won) : null;

  const others = shown.filter((writer) => writer !== best);
  const newWriters = others.filter(({ firstWeek }) => firstWeek >= lastWeek.start).map(({ first }) => first)
    .sort((a, b) => b.when - a.when).slice(0, SHOWN);
  const isNew = new Set(newWriters.map(({ studentId }) => studentId));
  const latest = best ? [] : others.filter(({ studentId }) => !isNew.has(studentId)).map(({ weeks }) => [...weeks.values()].at(-1).at(-1))
    .sort((a, b) => b.when - a.when).slice(0, SHOWN - newWriters.length);
  return { winner: best ? best.weeks.get(lastWeek.start).at(-1) : null, newWriters, latest };
}

/**
 * When a piece became public. A student without a school can turn a piece
 * private and public again, which gives it a new date: its first one counts,
 * so old writing never wins as new.
 */
function publicSince({ school, publishedAt, firstSubmittedAt, createdAt }) {
  if (!school && firstSubmittedAt) return new Date(firstSubmittedAt);
  return new Date(publishedAt || firstSubmittedAt || createdAt || 0);
}

function toPiece(article) {
  const student = article.authorStudent;
  const profileHref = publicStudentHref(student);
  return {
    id: String(article._id),
    studentId: String(student._id),
    when: publicSince(article),
    hidden: Boolean(student.hiddenFromStars),
    title: article.title,
    name: student.name || "Student",
    grade: article.authorGrade || student.grade || "",
    // Where it was written. A student without a school wrote it at none: the
    // school they typed themselves is not checked, so it is never shown.
    schoolName: article.school ? article.authorSchoolNameSnapshot || article.school.schoolName || "" : "",
    profileHref,
    // A photo is part of the profile, and as private as that is.
    photoUrl: profileHref ? student.photoUrl || "" : "",
  };
}

export async function loadStarStudents(now = new Date()) {
  const articles = await SchoolMagazineArticle.find(await publicWriting())
    .select("title authorStudent authorGrade authorSchoolNameSnapshot school publishedAt firstSubmittedAt createdAt")
    .populate("authorStudent", "name grade status isDeleted photoUrl hiddenFromStars publicProfile.visibility")
    .populate("school", "schoolName")
    .lean();
  const open = ({ authorStudent: student }) => student && !student.isDeleted && !HIDDEN_FROM_PUBLIC_STATUSES.includes(student.status);
  return chooseStars(articles.filter(open).map(toPiece), now);
}

/** Only what the home page shows of a star. */
const forVisitors = ({ id, title, name, grade, schoolName, profileHref, photoUrl }) => ({ id, title: hidePhones(title), name, grade, schoolName, profileHref, photoUrl });

export async function publicStars() {
  const { winner, newWriters, latest } = await loadStarStudents();
  return { winner: winner && forVisitors(winner), newWriters: newWriters.map(forVisitors), latest: latest.map(forVisitors) };
}
