/**
 * Independent students: people who joined Praavyo without a school.
 * Design: docs/product/independent-student-accounts.md
 *
 * Pure: no database, no React. The browser and the server share these rules.
 */
import { GRADE_CATALOG } from "./gradeLevels.js";
import { bsParts } from "./nepaliDate.js";

/** Independent students may also choose one of four bachelor years. */
export const BACHELOR_YEARS = ["Bachelor - 1st year", "Bachelor - 2nd year", "Bachelor - 3rd year", "Bachelor - 4th year"];
export const SELF_SIGNUP_GRADES = [...GRADE_CATALOG, ...BACHELOR_YEARS];

/** The grade exactly as listed, or "" when it is not one a student may pick. */
export function selfSignupGrade(value) {
  const text = String(value ?? "").trim();
  return SELF_SIGNUP_GRADES.find((grade) => grade.toLowerCase() === text.toLowerCase()) || "";
}

/** The running school year (AD start). A school year begins in Baisakh. */
export function currentSchoolYearStart(now = new Date()) {
  const parts = bsParts(now);
  if (parts) return parts.year - 57;
  return now.getMonth() > 3 || (now.getMonth() === 3 && now.getDate() >= 14) ? now.getFullYear() : now.getFullYear() - 1;
}

/** No school promotes them, so they confirm their grade once every school year. */
export function needsGradeConfirmation(student, now = new Date()) {
  const confirmed = Number(student?.gradeYearStart) || 0;
  return confirmed < currentSchoolYearStart(now);
}

export const INDEPENDENT_STUDENT_LABEL = "Independent student";

/** Where a participant is from. No school means they joined on their own. */
export function participantSchoolName(school) {
  return school ? school.schoolName || school.name || "School" : INDEPENDENT_STUDENT_LABEL;
}

/**
 * How a result with no school appears in public: not named, and with no link
 * to the certificate (which prints the name). Use for every public list.
 */
export function publicResultIdentity(achievement, fallbackName = "Student") {
  if (!achievement?.school) return { name: INDEPENDENT_STUDENT_LABEL, schoolName: INDEPENDENT_STUDENT_LABEL, certificateUrl: "" };
  return {
    name: achievement.certificateRecipientName || achievement.student?.name || fallbackName,
    schoolName: participantSchoolName(achievement.school),
    certificateUrl: achievement.certificateUrl || "",
  };
}

/** How long a code for connecting a school works. */
export const CONNECT_CODE_DAYS = 7;
export const CONNECT_CODE_LENGTH = 8;
// No 0/O, 1/I/L: the code is read aloud and copied by hand.
export const CONNECT_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** What was typed, as stored: "abcd-2345 " becomes "ABCD2345", or "" when it cannot be a code. */
export function normalizeConnectCode(value) {
  const code = String(value ?? "").toUpperCase().replace(/[\s-]/g, "");
  return code.length === CONNECT_CODE_LENGTH && [...code].every((letter) => CONNECT_CODE_ALPHABET.includes(letter)) ? code : "";
}

/** "ABCD2345" shown as "ABCD-2345". */
export function formatConnectCode(code) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
