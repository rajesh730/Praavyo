import { readersNow } from "../writing/readers.js";

/** The rules of a research topic. No database here. */
export const RESEARCH_PATH = "/student/khoj/research";
export const MAX_LINKS = 6;
export const MAX_FIND_OUT = 8;

const text = (value, most) => String(value ?? "").trim().slice(0, most);
const idOf = (value) => String(value?._id || value || "");

function linkFrom(row) {
  const typed = text(row?.url, 600);
  if (!typed) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return { error: true };
    return { name: text(row.name, 120) || url.hostname.replace(/^www\./, ""), url: url.href };
  } catch {
    return { error: true };
  }
}

/** What a giver typed: { value } to save, or { error } in words they understand. */
export function checkTopic(input) {
  const title = text(input?.title, 180);
  const question = text(input?.question, 300);
  if (!title) return { error: "Write the topic." };
  if (!question) return { error: "Write the question students should answer." };
  const links = (Array.isArray(input.links) ? input.links : []).slice(0, MAX_LINKS).map(linkFrom).filter(Boolean);
  if (links.some(({ error }) => error)) return { error: "One link is not a web address." };
  const lastDay = text(input.lastDay, 10);
  if (lastDay && !/^\d{4}-\d{2}-\d{2}$/.test(lastDay)) return { error: "Choose the last day again." };
  return {
    value: {
      title,
      question,
      about: text(input.about, 5000),
      findOut: (Array.isArray(input.findOut) ? input.findOut : []).map((line) => text(line, 200)).filter(Boolean).slice(0, MAX_FIND_OUT),
      links,
      lastDay,
      grades: [...new Set((Array.isArray(input.grades) ? input.grades : []).map((grade) => text(grade, 40)).filter(Boolean))],
    },
  };
}

/** Can students still add to it? `today`: the day in Nepal. */
export const isOpenTopic = (topic, today) => topic.status === "OPEN" && (!topic.lastDay || topic.lastDay >= today);

/** What a piece of writing needs of its topic to show one line about it. */
export const TOPIC_LINE = {
  path: "topic",
  select: "title giver school status isDeleted firstWriting",
  populate: { path: "firstWriting", select: "title status school isDeleted showOnSchoolWall isPublished isGlobalWallPublished" },
};

/** Can this school's people read the piece that started a topic? */
function startIsReadable(first, school) {
  if (!first || first.isDeleted) return false;
  if (!first.school) return first.status === "APPROVED";
  const readers = readersNow(first);
  return readers === "EVERYONE" || (readers === "SCHOOL" && idOf(first.school) === idOf(school));
}

/** { id, title } of the topic a piece belongs to, or null when this reader may not see that topic. */
export function topicLine(article, school = null) {
  const topic = article?.topic;
  if (!topic?.giver || topic.isDeleted || !["OPEN", "CLOSED"].includes(topic.status)) return null;
  if (topic.giver === "SCHOOL" && idOf(topic.school) !== idOf(school)) return null;
  if (topic.giver === "STUDENT" && !startIsReadable(topic.firstWriting, school)) return null;
  return { id: idOf(topic), title: topic.giver === "STUDENT" ? topic.firstWriting.title : topic.title };
}
