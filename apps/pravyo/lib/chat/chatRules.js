import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { mayWriteToOthers } from "@pravyo/core/gradeLevels";
import { PRAAVYO_HOUSE, sameLevel } from "./followRules";

/** The rules of messages between classmates. No database: screens and the server share them. */
export const MESSAGES_PATH = "/student/messages";
export const MOST_LETTERS = 500;
export const NAME_LETTERS = 40;
/** Groups one student may own, messages in one minute, and days a school can stop someone. */
export const MOST_GROUPS = 10;
export const MOST_A_MINUTE = 20;
export const PAUSE_DAYS = 7;

const id = (value) => String(value?._id || value || "");

export const classKey = ({ school, grade }) => `class:${id(school)}:${normalizeGradeValue(grade)}`;
export const pairKey = (one, other) => `pair:${[id(one), id(other)].sort().join(":")}`;

/** Only what is happening, never a word of it: a school's students share this channel. */
const CHANNEL = "student-chat:";
export const chatChannel = (school) => `${CHANNEL}${id(school)}`;
export const isChatChannel = (channel) => String(channel || "").startsWith(CHANNEL);
/** The school of a signed-in student, or Praavyo for one without a school. */
export const houseOf = (user) => user?.schoolId || (user?.independent ? PRAAVYO_HOUSE : "");
export const canHearChat = (channel, user) => user?.role === "STUDENT" && Boolean(houseOf(user)) && channel === chatChannel(houseOf(user));

/**
 * Whether `me` may see this chat. `mates`: the people of my class today, by id.
 * Someone who changed class or school drops out by this rule alone.
 */
export function maySee(chat, me, mates) {
  if (id(chat.school) !== id(me.school)) return false;
  if (chat.kind === "CLASS") return chat.key === classKey(me);
  const members = chat.members.map(id);
  return members.includes(id(me)) && members.some((one) => mates.has(one));
}

/**
 * Why `me` cannot write to `them`, in words for a student; "" when they can.
 * The same rules as the circle of chat.js, which has the last word.
 */
export function whyNotWrite(me, them, connected = false) {
  const first = String(them.name || "This student").trim().split(/\s+/)[0];
  const [iAmAlone, theyAreAlone] = [me, them].map(({ status }) => status === "INDEPENDENT");
  if (!mayWriteToOthers(me.grade)) return "You can write messages from Grade 6.";
  if (!mayWriteToOthers(them.grade)) return `${first} can get messages from Grade 6.`;
  if (iAmAlone && theyAreAlone) {
    if (!sameLevel(me.grade, them.grade)) return "You can only write to students near your grade.";
    return connected ? "" : `You can write when you and ${first} follow each other.`;
  }
  if (theyAreAlone) return "You can only write to students of your own grade in your school.";
  if (iAmAlone) return `${first} can only write to students of the same grade and school.`;
  const classmates = id(me.school) && id(me.school) === id(them.school) && normalizeGradeValue(me.grade) === normalizeGradeValue(them.grade);
  return classmates ? "" : "You can only write to students of your own grade in your school.";
}

/** Something a classmate wrote that `me` has not opened. */
export function isUnread(chat, me, mates) {
  if (!chat.last || id(chat.last.sender) === id(me) || !mates.has(id(chat.last.sender))) return false;
  const read = chat.reads?.[id(me)];
  return !read || new Date(read) < new Date(chat.last.at);
}

/**
 * Whose phones ring for a new message: those who had read all before it. So a
 * lively chat rings once, not at every message. `before`: the chat as it was.
 */
export function whoRings(before, people) {
  return people.map(id).filter((one) => {
    if (!before.last || id(before.last.sender) === one) return true;
    const read = before.reads?.[one];
    return Boolean(read) && new Date(read) >= new Date(before.last.at);
  });
}
