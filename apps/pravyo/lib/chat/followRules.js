import { gradeDigits, mayWriteToOthers } from "@pravyo/core/gradeLevels";

/** The rules of following, for students without a school. No database. */
export const MOST_FOLLOWS_A_DAY = 50;
/** Stands where a school stands for everyone else: Praavyo looks after these chats. */
export const PRAAVYO_HOUSE = "0".repeat(24);
export const CONNECTIONS_PATH = "/student/connections";

const id = (value) => String(value?._id || value || "");
const has = (list, one) => (list || []).some((item) => id(item) === id(one));
const hasOther = (list, one) => (list || []).some((item) => id(item) !== id(one));

/**
 * Only for messages, never for following. Nobody checks the age of someone who
 * joins alone, so grown-ups and children do not write to each other. "" = too
 * young to write to others.
 */
export function levelOf(grade) {
  if (!mayWriteToOthers(grade)) return "";
  if (/bachelor|master|college/i.test(String(grade))) return "COLLEGE";
  return gradeDigits(grade) <= 8 ? "MIDDLE" : "SECONDARY";
}
export const sameLevel = (one, other) => Boolean(levelOf(one)) && levelOf(one) === levelOf(other);

/**
 * How `me` stands to the other: NONE, FOLLOWING (I follow), FOLLOWER (they
 * follow me), CONNECTED (both), BLOCKED (by me) or CLOSED (they blocked me).
 */
export function tieState(tie, me) {
  if (has(tie?.blocked, me)) return "BLOCKED";
  if (hasOther(tie?.blocked, me)) return "CLOSED";
  const mine = has(tie?.follows, me);
  const theirs = hasOther(tie?.follows, me);
  if (mine) return theirs ? "CONNECTED" : "FOLLOWING";
  return theirs ? "FOLLOWER" : "NONE";
}

/** Followed me, and I have neither followed back nor said "Not now". */
export const waitsForMe = (tie, me) => tieState(tie, me) === "FOLLOWER" && !has(tie.answered, me);

/** Strangers are kept on Praavyo, where a report can be looked at. */
export const namesOtherApp = (text) => /whats\s*app|messenger|viber|insta(gram)?\b|snap\s*chat|telegram|tik\s*tok|face\s*book|discord/i.test(String(text || ""));
