import { hidePhones } from "../writing/hidePhones.js";

/**
 * Praavyo Khoj: a camp where students save Nepal's old words (owner,
 * 2026-12-28). It runs until Praavyo stops it, with no limit on words. A word
 * is public at once and Praavyo is alerted; a bad one is removed afterwards.
 * Points and levels are counted from the words, never stored.
 */
export const CAMP = "old-words";
export const KHOJ_PATH = "/khoj";
export const STUDENT_KHOJ_PATH = "/student/khoj";
export const POINTS = 10;

export const LEVELS = [
  { words: 10, name: "Explorer" },
  { words: 50, name: "Researcher", certificate: true },
  { words: 100, name: "Word Keeper", certificate: true },
];
export const levelOf = (count) => LEVELS.findLast(({ words }) => count >= words) || null;
export const nextLevel = (count) => LEVELS.find(({ words }) => count < words) || null;

export const TOLD_BY = ["Grandmother", "Grandfather", "Mother", "Father", "Another elder", "Teacher", "I knew it"];
export const REASONS = ["It is not a real word", "It is not respectful", "The meaning is wrong", "It has personal details"];
export const RULE = "Post real words, with respect. 3 removed posts = a 3-hour pause.";

const tidy = (value) => String(value ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
/** The same word, however it is typed. */
export const keyOf = (word) => tidy(word).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

const LINK = /https?:|www\.|@|\b[a-z0-9-]+\.(?:com|org|net|np|io|me|tv|xyz|info|ly)\b/i;
const BAD = new Set([
  "fuck", "fucking", "shit", "bitch", "asshole", "bastard", "dick", "pussy", "porn", "sex", "sexy",
  "muji", "mujhi", "machikne", "machikni", "chikne", "randi", "rando", "lado", "puti", "gandu", "bhalu",
  "मुजी", "माचिक्ने", "चिक्ने", "रन्डी", "रण्डी", "रन्डो", "लाडो", "पुती", "गाँडु", "गाँडू", "सेक्स",
]);
const isBad = (text) => (text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || []).some((part) => BAD.has(part));

/** What a student typed: { value } to save, or { error } in words they understand. */
export function checkWord(input, districts) {
  const word = tidy(input?.word);
  const meaning = tidy(input?.meaning);
  const { toldBy, district } = input || {};
  if (!/\p{L}/u.test(word)) return { error: "Write the word." };
  if (word.length > 40) return { error: "The word is too long. Write one word or a short saying." };
  if (meaning.length < 3) return { error: "Write what it means." };
  if (meaning.length > 300) return { error: "Make the meaning shorter: 300 letters at most." };
  if (!TOLD_BY.includes(toldBy)) return { error: "Choose who told you." };
  if (!districts.includes(district)) return { error: "Choose your district." };
  const both = `${word} ${meaning}`;
  if (hidePhones(both) !== both) return { error: "Phone numbers are not allowed here." };
  if (LINK.test(both)) return { error: "Links and email addresses are not allowed here." };
  if (isBad(both)) return { error: "Please use respectful words." };
  return { value: { word, meaning, toldBy, district, key: keyOf(word) } };
}

const HOUR = 3600000;
const FORGET = 30 * 24 * HOUR;

/** After one more removed post: every third one pauses, first 3 hours, then a day. 30 quiet days clear it. */
export function afterRemoval(member, now) {
  const last = member?.lastRemovedAt ? new Date(member.lastRemovedAt).getTime() : 0;
  const removals = (now - last > FORGET ? 0 : member?.removals || 0) + 1;
  const pause = removals % 3 === 0 ? (removals === 3 ? 3 : 24) * HOUR : 0;
  const until = member?.pausedUntil ? new Date(member.pausedUntil) : null;
  return { removals, lastRemovedAt: new Date(now), pausedUntil: pause ? new Date(now + pause) : until };
}

/** "4:30 pm", with the day when it is not today, in Nepal. */
export function nepalMoment(date, now = Date.now()) {
  const show = (options) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", ...options });
  const day = show({ day: "numeric", month: "long" });
  const time = show({ hour: "numeric", minute: "2-digit", hour12: true }).format(date).toLowerCase();
  return day.format(date) === day.format(now) ? time : `${time} on ${day.format(date)}`;
}
