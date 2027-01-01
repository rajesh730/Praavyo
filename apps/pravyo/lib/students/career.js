import { gradeDigits } from "@pravyo/core/gradeLevels";

/** The words of the career page. No database: screens and routes share it. */
export const MAX_DREAMS = 3;
export const MAX_BEST = 3;

const ENJOY = {
  label: "I enjoy",
  ask: "What do you enjoy?",
  choices: ["Drawing", "Stories", "Singing", "Dancing", "Playing outside", "Animals", "Plants", "Numbers", "Making things", "Helping others"],
};
const CURIOUS = {
  label: "I am curious about",
  ask: "What are you curious about?",
  choices: ["Science", "Computers", "Art and design", "Writing", "Nature and farming", "Music and dance", "Sports", "History and culture", "How the body works", "Building things"],
};
const BECOME = {
  label: "I want to become",
  ask: "What do you want to become?",
  choices: ["Teacher", "Doctor or nurse", "Engineer", "Software maker", "Artist or designer", "Writer or journalist", "Farmer or plant scientist", "Business owner", "Cook or hotel work", "I don't know yet"],
};

/** The question grows up with the student (owner's plan, 2027-01-01). */
export function dreamWords(grade, { lifelong = false } = {}) {
  const text = String(grade || "");
  if (lifelong || /bachelor|master|college/i.test(text)) return BECOME;
  const number = gradeDigits(text);
  if (number >= 9) return BECOME;
  return number >= 6 ? CURIOUS : ENJOY;
}

/** The steps a student can still plan: none before Grade 6, none already passed. */
export function plannedSteps(grade, { lifelong = false } = {}) {
  const number = gradeDigits(grade);
  if (lifelong || !(number >= 6)) return [];
  return [...(number <= 10 ? [["after10", "After Grade 10"]] : []), ...(number <= 12 ? [["after12", "After Grade 12"]] : [])];
}

const line = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const BEST_KEY = /^(entry|writing|award):[a-f0-9]{24}$/;

/** Only what was sent is changed, so each small form saves its own part. */
export function cleanCareerInput(body) {
  if (!body || typeof body !== "object") return { error: "Send what you want to change" };
  const value = {};
  if ("dreams" in body) {
    if (!Array.isArray(body.dreams)) return { error: "Choose from the list, or write your own" };
    value.dreams = [...new Set(body.dreams.map((dream) => line(dream, 60)).filter(Boolean))];
    if (value.dreams.length > MAX_DREAMS) return { error: `Choose up to ${MAX_DREAMS}` };
  }
  for (const [field, max] of [["lookingFor", 160], ["after10", 120], ["after12", 120]]) {
    if (field in body) value[field] = line(body[field], max);
  }
  if ("best" in body) {
    if (!Array.isArray(body.best)) return { error: "Choose from the list" };
    value.best = [...new Set(body.best.map(String))];
    if (value.best.length > MAX_BEST) return { error: `Choose up to ${MAX_BEST}` };
    if (!value.best.every((key) => BEST_KEY.test(key))) return { error: "Choose from the list" };
  }
  return Object.keys(value).length ? { value } : { error: "Send what you want to change" };
}
