import { CV_COLOURS, CV_DESIGNS } from "@/lib/students/cvDesign";
import { hidePhones } from "@/lib/writing/hidePhones";

/**
 * A student's CV. It is made from the profile, so it is never empty and never
 * invented; `cv` on the student holds only what they changed on it. No
 * database: the screen and the server share these rules.
 */
const WON = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];
const LINES = { line: 160, about: 600, phone: 20, email: 120, address: 120 };
const LISTS = { languages: 8, interests: 10 };
const MAX_SKILLS = 9;
const ITEM = /^(?:(?:entry|award|writing|recommendation):[a-f0-9]{24}|photo|skills)$/;
export const CV_LANGUAGES = ["Nepali", "English", "Hindi", "Maithili", "Bhojpuri", "Tharu", "Tamang", "Newari", "Magar"];

/** The first "About me", from what Praavyo knows about the student. Every word is a fact. */
export function firstAbout(page) {
  const where = [page.grade && `a ${page.grade} student`, page.school?.name && `${page.grade ? "at" : "a student at"} ${page.school.name}`].filter(Boolean).join(" ");
  const prize = page.awards.find(({ placement }) => WON.includes(placement));
  return [
    where && `I am ${where}.`,
    prize && `My best result: ${prize.title}.`,
  ].filter(Boolean).join(" ");
}

/** What stands on the CV until the student writes their own. */
export const cvStart = (page) => ({ line: page.headline || "", about: page.bio || firstAbout(page) });

/** What the form starts with: the student's own words, or the ones made for them. */
export function cvForm(page, cv = {}) {
  const start = cvStart(page);
  return {
    line: cv.line || start.line,
    about: cv.about || start.about,
    phone: cv.phone || "",
    email: cv.email || "",
    address: cv.address || "",
    languages: cv.languages || [],
    interests: cv.interests || [],
    hidden: cv.hidden || [],
    design: cv.design || CV_DESIGNS[0].id,
    colour: cv.colour || "",
  };
}

/** Words nobody changed are not saved, so they keep following the profile. */
export function cvToSave(page, form) {
  const start = cvStart(page);
  return { ...form, line: form.line.trim() === start.line ? "" : form.line, about: form.about.trim() === start.about ? "" : form.about };
}

export function cleanCv(body) {
  if (!body || typeof body !== "object") return { error: "Send what you want to change" };
  const value = {};
  for (const [field, max] of Object.entries(LINES)) {
    const text = String(body[field] ?? "").trim();
    value[field] = (field === "about" ? text.replace(/\n{3,}/g, "\n\n") : text.replace(/\s+/g, " ")).slice(0, max);
  }
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) return { error: "Check your email address" };
  if (value.phone && !/^\+?[\d\s-]{7,20}$/.test(value.phone)) return { error: "Check your phone number" };
  for (const [field, max] of Object.entries(LISTS)) {
    const list = Array.isArray(body[field]) ? body[field] : [];
    value[field] = [...new Set(list.map((word) => String(word ?? "").replace(/\s+/g, " ").trim().slice(0, 40)).filter(Boolean))].slice(0, max);
  }
  value.design = CV_DESIGNS.some(({ id }) => id === body.design) ? body.design : "";
  value.colour = CV_COLOURS.some(([id]) => id === body.colour) ? body.colour : "";
  value.hidden = [...new Set((Array.isArray(body.hidden) ? body.hidden : []).map(String).filter((key) => ITEM.test(key)))].slice(0, 300);
  return { value };
}

/**
 * What an empty part shows on the screen, so a new student sees what a CV is.
 * Always marked as an example, and never in the PDF.
 */
export const CV_EXAMPLES = {
  roles: { title: "Class monitor", by: "My school", text: "I help my teacher and look after the class." },
  projects: { title: "Water mill model", text: "Made from bamboo and paper for the science fair." },
  awards: { title: "Spelling contest – 2nd place", by: "Community library", kind: "AWARD" },
  skills: "Drawing, teamwork, speaking in front of people",
  languages: "Nepali, English",
  interests: "Chess, football, reading",
};

/** Each skill with one thing that proves it, a different one where there is one. */
function skillsOf(skills) {
  const rows = skills.slice(0, MAX_SKILLS).map(({ name, proof = [], teachers = [] }) => ({ name: hidePhones(name), from: proof, proof: teachers[0] ? `Confirmed by ${teachers[0]}` : "" }));
  const used = new Set();
  // Who has the fewest to choose from chooses first.
  for (const row of [...rows].sort((a, b) => a.from.length - b.from.length)) {
    if (!row.from.length) continue;
    row.proof = row.from.find((title) => !used.has(title)) || row.from[0];
    used.add(row.proof);
  }
  return rows.map(({ name, proof }) => ({ name, proof }));
}

/** The CV's parts, in order, without what the student left out. */
export function cvParts(page, form) {
  const shown = (key) => !form.hidden.includes(key);
  const rows = (list) => list.filter((item) => shown(item.key));
  return {
    roles: rows(page.roles),
    // Older records may have no school history: the school now is known anyway.
    education: page.education.length || !page.school?.name ? page.education : [{ id: page.school.id, name: page.school.name, firstGrade: page.grade, lastGrade: page.grade, current: true }],
    projects: rows(page.projects),
    awards: rows(page.awards),
    activities: rows(page.activities),
    writings: rows(page.writings),
    skills: shown("skills") ? skillsOf(page.skills) : [],
    recommendations: page.recommendations.map((row) => ({ ...row, key: `recommendation:${row.id}` })).filter((row) => shown(row.key)),
  };
}
