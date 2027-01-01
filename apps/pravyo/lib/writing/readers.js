import { gradeDigits } from "@pravyo/core/gradeLevels";

/**
 * Who can read a piece of writing, and whether the school reads it first
 * (owner, 2027-01-01). No database here: the screens and the server use it.
 *
 *   ONLY_ME   nobody else
 *   SCHOOL    the student's own school
 *   EVERYONE  every school, and Praavyo's public pages
 *
 * The student asks. Up to Grade 10 the school reads the piece first and
 * decides: it may choose fewer readers than the student asked for, never more.
 * Grades 11 and 12, and students without a school, share at once.
 */
export const READERS = {
  ONLY_ME: { name: "Only me", about: "Nobody else can read it." },
  SCHOOL: { name: "My school", about: "Students and teachers of my school." },
  EVERYONE: { name: "Everyone", about: "Every school, and Praavyo's public pages." },
};

export const MAX_COMMENT = 1000;

/** `.select(WITH_REVIEW)`: also what only the student and the school may see. */
export const WITH_REVIEW = "+comments +sentBack +beforeSchoolEdit";

export function schoolReadsFirst(grade) {
  if (/bachelor/i.test(String(grade || ""))) return false;
  return !(gradeDigits(grade) >= 11);
}

/** The fields of a piece that is shared now, with the school or with everyone. */
export function sharedWith(readers, publishedAt = null) {
  const everyone = readers === "EVERYONE";
  return {
    status: "APPROVED",
    showOnSchoolWall: true,
    isPublished: everyone,
    isGlobalWallPublished: everyone,
    publishedAt: everyone ? publishedAt || new Date() : null,
  };
}

/** "SCHOOL" or "EVERYONE", or "" when the request names neither. */
export const wantedFrom = (value) => (["SCHOOL", "EVERYONE"].includes(String(value || "").toUpperCase()) ? String(value).toUpperCase() : "");

/** Who can read it now. */
export function readersNow(writing) {
  if (writing.isPublished || writing.isGlobalWallPublished) return "EVERYONE";
  return writing.showOnSchoolWall && !["DRAFT", "REJECTED"].includes(writing.status) ? "SCHOOL" : "ONLY_ME";
}

/** Shared with the school, and the student asked it to share with everyone. */
export const asksForEveryone = (writing) =>
  writing.status === "SUBMITTED" && writing.wantedReaders === "EVERYONE" && readersNow(writing) === "SCHOOL";

/** What the school has to do with it: TO_READ, BACK (with the student) or SHARED. */
export function deskState(writing) {
  if (writing.status === "REJECTED") return "BACK";
  return readersNow(writing) === "ONLY_ME" || asksForEveryone(writing) ? "TO_READ" : "SHARED";
}
