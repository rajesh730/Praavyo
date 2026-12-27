import { nepalDay, nepalHour } from "@/lib/shared/nepalTime";

/**
 * When each Praavyo Desk post comes out, and where readers find it: 24 hours
 * on the Wall, and after that in Learn for good. Days are Nepal days,
 * "2026-12-26", and a moment is "2026-12-26T07", the hour in Nepal.
 */

export const DESK_COLUMNS = ["Word of the Day", "Science Corner", "Riddle Time", "Know Nepal", "Finish the Story", "Study Smart", "Poem of the Week", "AI and You", "Living Together", "You Can Do It"];

/** The still pictures a poster can have (components/desk/PosterArt.js). The moving ones are in readyScenes.js. */
export const DESK_LOOKS = { mountain: "Mountain", road: "Road", kite: "Kite", lamp: "Lamp", stars: "Night sky", river: "River", plant: "Plant", book: "Book", friends: "Friends" };

/** The three cards on the Wall, in their order. The same three parts are in Learn. */
export const DESK_SECTIONS = { learn: "Learn with video", motivation: "Motivation", reply: "Students reply" };
export const kindOf = (post) => post.kind || "post";
export const sectionOf = (post) => ({ lesson: "learn", poster: "motivation", video: "motivation" })[kindOf(post)] || "reply";

/** One post comes out at each of these hours, of this section when it has one left. vercel.json has a job after each. */
export const DESK_TIMES = [
  { hour: 7, name: "Morning", section: "motivation" },
  { hour: 13, name: "Afternoon", section: "learn" },
  { hour: 18, name: "Evening", section: "reply" },
];
export const timeName = (hour) => DESK_TIMES.find((time) => time.hour === hour)?.name || "";

export const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);
const momentOf = (day, hour) => `${day}T${String(hour).padStart(2, "0")}`;
export const momentNow = (now = new Date()) => momentOf(nepalDay(now), nepalHour(now));
const dayOf = (moment) => moment.slice(0, 10);
const dayBefore = (moment) => addDays(dayOf(moment), -1) + moment.slice(10);

const outAt = (post) => momentOf(post.day, post.hour);
const byTime = (a, b) => outAt(a).localeCompare(outAt(b));
export const isOut = (post, now) => Boolean(post.day) && outAt(post) <= now;
const isOnWall = (post, now) => isOut(post, now) && outAt(post) > dayBefore(now);

/** Posts saved before 2026-12-27 have a day but no hour: those of one day get its hours in turn. */
export function withHours(posts) {
  const count = {};
  return posts.map((post) => {
    if (!post.day || Number.isInteger(post.hour)) return post;
    const time = { motivation: 0, learn: 1 }[sectionOf(post)] ?? (count[post.day] = (count[post.day] ?? -1) + 1);
    return { ...post, hour: DESK_TIMES[Math.min(time, 2)].hour };
  });
}

/**
 * The posts with their times set again: those already out keep theirs, and
 * the others take the coming times one by one. Where a time's own section has
 * none left, the one with the most waiting goes instead. While the desk is off they
 * wait without a time, so it goes on from there when it is turned on.
 */
export function arrange(posts, now, on) {
  const waiting = Object.keys(DESK_SECTIONS).map((section) => posts.filter((post) => !isOut(post, now) && sectionOf(post) === section));
  const lineOf = (section) => waiting[Object.keys(DESK_SECTIONS).indexOf(section)];
  const coming = [];
  for (let day = dayOf(now); waiting.some((line) => line.length); day = addDays(day, 1)) {
    for (const { hour, section } of DESK_TIMES) {
      if (momentOf(day, hour) <= now) continue;
      const line = lineOf(section).length ? lineOf(section) : waiting.reduce((most, one) => (one.length > most.length ? one : most));
      if (line.length) coming.push({ ...line.shift(), day: on ? day : "", hour: on ? hour : null });
    }
  }
  return [...posts.filter((post) => isOut(post, now)).sort(byTime), ...coming];
}

/** Moves a waiting post `up`, `down` or to be the `next` one, among those of its section. */
export function move(posts, id, to, now) {
  const section = sectionOf(posts.find((post) => post.id === id));
  const line = posts.filter((post) => !isOut(post, now) && sectionOf(post) === section);
  const from = line.findIndex((post) => post.id === id);
  if (from < 0) return posts;
  const place = { up: from - 1, down: from + 1, next: 0 }[to] ?? from;
  const [post] = line.splice(from, 1);
  line.splice(Math.max(place, 0), 0, post);
  return [...posts.filter((one) => !line.includes(one)), ...line];
}

/** A post as readers get it. An answer comes out only on a later day than its question. */
const forReaders = (now) => (post) => {
  const { id, kind, look, film, column, title, en, ne, task, answer } = post;
  // One that is in Learn before its turn has no date yet.
  const day = isOut(post, now) ? post.day : "";
  return {
    id, kind: kind || "post", look: look || "", film: film || "", column, title, day, isToday: day === dayOf(now), en, ne: ne || "", task: { en: task?.en || "", ne: task?.ne || "" },
    answer: day && day < dayOf(now) && answer?.en ? { en: answer.en, ne: answer.ne || answer.en } : null,
  };
};

/** Everything readers may open, also while the desk is off: what has come out, newest first, and then what is in Learn early. */
export function allOpen(desk, now) {
  const posts = withHours(desk?.posts || []);
  return [...posts.filter((post) => isOut(post, now)).sort(byTime).reverse(), ...posts.filter((post) => post.early && !isOut(post, now))].map(forReaders(now));
}

/** What is on the Wall: the last 24 hours, the oldest first, as a story is read. */
export const onWall = (desk, now) => (desk?.on ? withHours(desk.posts).filter((post) => isOnWall(post, now)).sort(byTime).map(forReaders(now)) : []);

/** What Learn keeps, by section: all that has left the Wall, and what was put there early. `film`: a shared lesson, there at once. */
export function library(desk, now, film = "") {
  const early = new Set((desk?.posts || []).filter((post) => post.early).map(({ id }) => id));
  const wall = new Set(onWall(desk, now).filter((post) => !early.has(post.id) && (!film || post.film !== film)).map(({ id }) => id));
  const kept = allOpen(desk, now).filter(({ id }) => !wall.has(id));
  return Object.fromEntries(Object.keys(DESK_SECTIONS).map((section) => [section, kept.filter((post) => sectionOf(post) === section)]));
}

/** The sections of a library as one feed: a lesson, motivation, one to reply to, and again, while there are any. */
export function mixed(groups) {
  const lines = Object.keys(DESK_SECTIONS).map((section) => groups[section]);
  return Array.from({ length: Math.max(...lines.map((line) => line.length)) }, (_, turn) => lines.map((line) => line[turn])).flat().filter(Boolean);
}
