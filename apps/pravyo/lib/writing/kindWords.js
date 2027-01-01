import { gradeDigits } from "@pravyo/core/gradeLevels";
import { hidePhones } from "./hidePhones.js";
import { isBad, LINK } from "../khoj/khoj.js";

/** The rules of comments and likes. No database: screens and the server share them. */
export const READY_SENTENCES = ["Well written!", "I learned something", "This made me smile", "I felt the same", "Please write more", "Beautiful picture"];
export const REPORT_REASONS = ["It is unkind", "It asks for my phone, address or a photo", "It is about something else"];
export const MAX_WORDS = 300;
/** One person under one piece. */
export const MAX_COMMENTS = 3;
const OWN_WORDS_FROM = 6;

/**
 * Own words pass only between people of the same school, from Grade 6 up, so
 * nobody unknown can write to a child. Everyone else has the ready sentences.
 */
export function mayUseOwnWords({ role, grade, school }, writingSchool) {
  if (!school || !writingSchool || String(school) !== String(writingSchool)) return false;
  return role === "TEACHER" || gradeDigits(grade) >= OWN_WORDS_FROM || /bachelor|master|college/i.test(String(grade || ""));
}

/** What was typed: { value } to save, or { error } in plain words. */
export function checkOwnWords(input, { most = MAX_WORDS, least = 2 } = {}) {
  const text = String(input ?? "").normalize("NFC").replace(/\s+/g, " ").trim();
  if (text.length < least) return { error: "Write something first." };
  if (text.length > most) return { error: `Make it shorter: ${most} letters at most.` };
  if (hidePhones(text) !== text) return { error: "Phone numbers are not allowed here." };
  if (LINK.test(text)) return { error: "Links and email addresses are not allowed here." };
  if (isBad(text)) return { error: "Please use kind words." };
  return { value: text };
}

/** "Asmita and others like this". Never a number: only the writer sees how many. `names`: first names of others. */
export function likeLine({ liked = false, names = [], more = false } = {}) {
  const who = [...(liked ? ["You"] : []), ...names].slice(0, 2);
  if (!who.length) return "";
  const others = more || (liked ? 1 : 0) + names.length > who.length;
  if (others) return `${who.join(", ")} and others like this`;
  if (who.length === 2) return `${who.join(" and ")} like this`;
  return who[0] === "You" ? "You like this" : `${who[0]} likes this`;
}
