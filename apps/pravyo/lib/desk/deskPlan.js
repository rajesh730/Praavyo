/** Which Praavyo Desk post stands on which day. Days are Nepal days, "2026-12-26". */

export const DESK_COLUMNS = ["Word of the Day", "Science Corner", "Riddle Time", "Know Nepal", "Finish the Story", "Study Smart", "Poem of the Week", "AI and You", "Living Together", "You Can Do It"];

/** The still pictures a poster can have (components/desk/PosterArt.js). The moving ones are in readyScenes.js. */
export const DESK_LOOKS = { mountain: "Mountain", road: "Road", kite: "Kite", lamp: "Lamp", stars: "Night sky", river: "River", plant: "Plant", book: "Book", friends: "Friends" };

/** Each kind has its own line of days. Readers see a day's in this order. */
const KINDS = ["lesson", "video", "poster", "post"];
export const kindOf = (post) => post.kind || "post";

/** Readers see the posts of this many days. */
const WEEK = 7;
export const MOST_A_DAY = 3;

export const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);

export const wasShown = (post, today) => Boolean(post.day) && post.day <= today;

/**
 * The posts with their days set again: those already shown keep theirs, and
 * the others follow, `perDay` a day, with no day missed. While the desk is off they
 * wait without a day, so it goes on from there when it is turned on.
 */
export function arrange(posts, today, on, perDay = 1) {
  const shown = posts.filter((post) => wasShown(post, today)).sort((a, b) => a.day.localeCompare(b.day));
  const first = Math.min(shown.filter(({ day }) => day === today).length, perDay);
  const waiting = posts.filter((post) => !wasShown(post, today)).map((post, index) => ({ ...post, day: on ? addDays(today, Math.floor((first + index) / perDay)) : "" }));
  return [...shown, ...waiting];
}

/** How many a day. Lessons go out as soon as they are good: students choose among them. */
const paceOf = (kind, perDay) => ({ post: perDay, lesson: Infinity })[kind] ?? 1;

/** Every kind with its days set again: `perDay` posts, one poster and one video a day, lessons at once. */
export const arrangeAll = (posts, today, on, perDay) =>
  [...KINDS].reverse().flatMap((kind) => arrange(posts.filter((post) => kindOf(post) === kind), today, on, paceOf(kind, perDay)));

/** Moves a waiting post `up`, `down` or to be the `next` one. */
export function move(posts, id, to, today) {
  const from = posts.findIndex((post) => post.id === id);
  if (from < 0 || wasShown(posts[from], today)) return posts;
  const firstWaiting = posts.findIndex((post) => !wasShown(post, today));
  const place = { up: from - 1, down: from + 1, next: firstWaiting }[to] ?? from;
  const others = posts.filter((post) => post.id !== id);
  others.splice(Math.min(Math.max(place, firstWaiting), others.length), 0, posts[from]);
  return others;
}

/** Every lesson that has come out, newest first. They stay, also after their week and while the desk is off. */
export const lessonsOf = (desk, today) =>
  (desk?.posts || [])
    .filter((post) => kindOf(post) === "lesson" && wasShown(post, today))
    .sort((a, b) => b.day.localeCompare(a.day))
    .map(({ id, film, column, title, ne }) => ({ id, film, subject: column, title, ne: ne || "" }));

/** What readers see, the newest day first. An answer comes out only on a later day than its question. */
export function readersSee(desk, today) {
  if (!desk?.on) return [];
  return desk.posts
    .filter((post) => wasShown(post, today) && post.day > addDays(today, -WEEK))
    .sort((a, b) => b.day.localeCompare(a.day) || KINDS.indexOf(kindOf(a)) - KINDS.indexOf(kindOf(b)))
    .map(({ id, kind, look, film, column, title, day, en, ne, task, answer }) => ({
      id, kind: kind || "post", look: look || "", film: film || "", column, title, day, isToday: day === today, en, ne: ne || "", task: { en: task?.en || "", ne: task?.ne || "" },
      answer: day < today && answer?.en ? { en: answer.en, ne: answer.ne || answer.en } : null,
    }));
}
