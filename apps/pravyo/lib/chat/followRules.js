import { gradeDigits, mayWriteToOthers } from "@pravyo/core/gradeLevels";

/** The rules of following, for students without a school. No database. */
export const MOST_FOLLOWS_A_DAY = 20;
/** Stands where a school stands for everyone else: Praavyo looks after these chats. */
export const PRAAVYO_HOUSE = "0".repeat(24);

const id = (value) => String(value?._id || value || "");

/**
 * Nobody checks the age of someone who joins alone, so grown-ups and children
 * are kept apart by level. "" = too young to write to others.
 */
export function levelOf(grade) {
  if (!mayWriteToOthers(grade)) return "";
  if (/bachelor|master|college/i.test(String(grade))) return "COLLEGE";
  return gradeDigits(grade) <= 8 ? "MIDDLE" : "SECONDARY";
}
export const sameLevel = (one, other) => Boolean(levelOf(one)) && levelOf(one) === levelOf(other);

/** How `me` stands to the other: NONE, ASKED (I follow), ASKS (they follow me), FRIENDS (both) or CLOSED. */
export function tieState(tie, me) {
  const mine = (tie?.follows || []).some((one) => id(one) === id(me));
  const theirs = (tie?.follows || []).some((one) => id(one) !== id(me));
  if (mine && theirs) return "FRIENDS";
  if (mine) return "ASKED";
  if ((tie?.saidNo || []).some((one) => id(one) !== id(me))) return "CLOSED";
  return theirs && !(tie.saidNo || []).some((one) => id(one) === id(me)) ? "ASKS" : "NONE";
}

/** Strangers are kept on Praavyo, where a report can be looked at. */
export const namesOtherApp = (text) => /whats\s*app|messenger|viber|insta(gram)?\b|snap\s*chat|telegram|tik\s*tok|face\s*book|discord/i.test(String(text || ""));
