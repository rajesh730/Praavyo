import { POINTS as WORD_POINTS, STUDENT_KHOJ_PATH } from "../khoj/khoj.js";

/**
 * A student's points (owner, 2026-12-28): one total from everything they do,
 * and the same rules for every student, with or without a school. Counted from
 * the records themselves, never stored, so a removed record takes its points
 * with it. What a student only says about themselves gives none. A word or a
 * piece of writing gives 1: it should not be easy (owner, 2026-12-28).
 */
export const ACTIVITIES = [
  { id: "words", name: "Old words saved", how: "Save an old word in Khoj", each: WORD_POINTS, href: STUDENT_KHOJ_PATH },
  { id: "writing", name: "Published writing", how: "Publish a piece of writing", each: 1, href: "/student/writing" },
  { id: "events", name: "Events and trainings", how: "Take part in an event or training", each: 30, href: "/student/events" },
  { id: "prizes", name: "Prizes", how: "Win a prize", each: 50, href: "/student/journey/achievements" },
  { id: "portfolio", name: "Verified portfolio items", how: "Get a portfolio item verified", each: 20, href: "/student/journey/portfolio" },
];

/** Published writing, the only writing that counts (the same rule as the query in studentPoints.js). */
export const givesPoint = (article) => Boolean(!article.isDeleted && (article.isPublished || article.status === "APPROVED"));

/** Opens the profile picture (lib/students/photoLock.js). */
export const PHOTO_POINTS = 100;

/** `counts`: { words, writing, events, prizes, portfolio }. */
export function addUp(counts) {
  const parts = ACTIVITIES.map(({ id, each }) => ({ id, count: counts[id] || 0, points: (counts[id] || 0) * each }));
  return { total: parts.reduce((sum, { points }) => sum + points, 0), parts };
}
