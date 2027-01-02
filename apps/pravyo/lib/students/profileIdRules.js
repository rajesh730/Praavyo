import { escapeRegex } from "@/lib/shared/pagination";

/** The ID students share to be found, and how the search reads what was typed. No database. */
const MOST_NAME = 12;

/** "Kiran Joshi" and 4821 -> "kiran-4821". A name in Nepali letters gives "student-4821". */
export function profileIdFor(name, number) {
  const first = String(name || "").trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, "").slice(0, MOST_NAME);
  return `${first || "student"}-${number}`;
}

/** As kept in the database, or "" when this cannot be an ID: "ID: Kiran 4821" -> "kiran4821". */
export function profileIdKey(typed) {
  const key = String(typed || "").toLowerCase().replace(/^\s*id\b/, "").replace(/[^a-z0-9]/g, "");
  return /^[a-z]{1,12}\d{4,8}$/.test(key) ? key : "";
}

/** A part of an ID, for the search: "4821", "kiran-48" or "kiran 48". Null when it cannot be one. */
export function profileIdPart(typed) {
  const [, name, number] = String(typed || "").toLowerCase().replace(/^\s*id\b[:\s]*/, "").trim().match(/^([a-z]{0,12})[\s-]*(\d{2,8})$/) || [];
  // Two digits alone are a grade.
  if (!number || (!name && number.length < 3) || /^(grade|class)$/.test(name)) return null;
  return new RegExp(`^${name || "[a-z]+"}-${number}`);
}

/**
 * Every word must fit, in any order: a part of the name, the grade ("9",
 * "grade 9"), or the line under the name. Numbers never look into that line.
 */
export function studentWords(typed) {
  const all = String(typed || "").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  const words = all.filter((word) => !/^(grade|class)$/i.test(word));
  return (words.length ? words : all).map((word) => {
    const grade = word.match(/^(?:grade|class)?(\d{1,2})$/i)?.[1];
    if (grade) return { grade: new RegExp(`(^|\\D)${grade}(\\D|$)`) };
    const part = new RegExp(escapeRegex(word), "i");
    const places = [{ name: part }];
    if (/^bach/i.test(word)) places.push({ grade: part });
    if (word.length > 2 && !/\d/.test(word)) places.push({ "publicProfile.headline": part });
    return { $or: places };
  });
}
