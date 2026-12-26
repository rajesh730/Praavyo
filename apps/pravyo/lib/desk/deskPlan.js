/** Which Praavyo Desk post stands on which day. Days are Nepal days, "2026-12-26". */

export const DESK_COLUMNS = ["Word of the Day", "Science Corner", "Riddle Time", "Know Nepal", "Finish the Story", "Study Smart", "Poem of the Week", "AI and You", "Living Together", "You Can Do It"];

/** With nothing newer, the last post stays this many days. */
const STAYS = 3;

export const addDays = (day, count) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86400000).toISOString().slice(0, 10);

export const wasShown = (post, today) => Boolean(post.day) && post.day <= today;

/**
 * The posts with their days set again: those already shown keep theirs, and
 * the others follow one a day, with no day missed. While the desk is off they
 * wait without a day, so it goes on from there when it is turned on.
 */
export function arrange(posts, today, on) {
  const shown = posts.filter((post) => wasShown(post, today)).sort((a, b) => a.day.localeCompare(b.day));
  const first = shown.at(-1)?.day === today ? 1 : 0;
  const waiting = posts.filter((post) => !wasShown(post, today)).map((post, index) => ({ ...post, day: on ? addDays(today, first + index) : "" }));
  return [...shown, ...waiting];
}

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

/** What readers see today, or null. An answer comes out only on a later day than its question. */
export function shownNow(desk, today) {
  if (!desk?.on) return null;
  const shown = desk.posts.filter((post) => wasShown(post, today)).sort((a, b) => a.day.localeCompare(b.day));
  const post = shown.at(-1);
  if (!post || post.day < addDays(today, 1 - STAYS)) return null;
  const asked = post.day < today && post.answer?.en ? post : shown.at(-2);
  const { id, column, title, en, ne, task } = post;
  return {
    id, column, title, en, ne: ne || "", task: { en: task?.en || "", ne: task?.ne || "" },
    solved: asked?.answer?.en ? { title: asked.title, en: asked.answer.en, ne: asked.answer.ne || asked.answer.en } : null,
  };
}
