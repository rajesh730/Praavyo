import { randomUUID } from "crypto";
import Desk from "@pravyo/db/models/Desk";
import connectDB from "@/lib/infrastructure/db";
import { DESK_COLUMNS, DESK_LOOKS, MOST_A_DAY, arrangeAll, kindOf, move, wasShown } from "@/lib/desk/deskPlan";
import { READY_FILMS, READY_LESSONS } from "@/lib/desk/readyFilms";
import { READY_POSTS } from "@/lib/desk/readyPosts";
import { READY_QUOTES } from "@/lib/desk/readyQuotes";
import { READY_SCENES } from "@/lib/desk/readyScenes";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { nepalDay } from "@/lib/shared/nepalTime";
import { plural } from "@/lib/shared/plural";

const refuse = (message, status = 400) => { throw new APIError(message, status, status === 404 ? "NOT_FOUND" : "INVALID"); };
const text = (value, most, name) => {
  const clean = typeof value === "string" ? value.replace(/\r/g, "").trim() : "";
  if (clean.length > most) refuse(`${name} is too long`);
  return clean;
};
const both = (value, name) => ({ en: text(value?.en, 300, name), ne: text(value?.ne, 300, name) });

function cleanPost(body) {
  const post = {
    column: body?.column, title: text(body?.title, 120, "The title"),
    en: text(body?.en, 1500, "The English text"), ne: text(body?.ne, 1500, "The Nepali text"),
    task: both(body?.task, "The task"), answer: both(body?.answer, "The answer"),
  };
  if (!DESK_COLUMNS.includes(post.column)) refuse("Choose a column");
  if (!post.title || !post.en) refuse("Write a title and the English text");
  return post;
}

const NOTHING_ASKED = { task: { en: "", ne: "" }, answer: { en: "", ne: "" } };

/** A poster: its words are its title too, so that lists and alerts can name it. */
function cleanPoster(body) {
  const en = text(body?.en, 120, "The English text");
  if (!en) refuse("Write the English text");
  if (![DESK_LOOKS, READY_SCENES].some((pictures) => Object.hasOwn(pictures, body.look))) refuse("Choose a picture");
  return { kind: "poster", column: "Quote", title: en, en, ne: text(body.ne, 160, "The Nepali text"), look: body.look, ...NOTHING_ASKED };
}

/** A quote with its own moving picture (desk-studio/posters) shows that one. Those come first. */
const madeQuote = ({ ready, ...quote }) => {
  const id = `quote-${ready}`;
  return { ...cleanPoster({ ...quote, look: Object.hasOwn(READY_SCENES, id) ? id : quote.look }), id, day: "" };
};
const moves = ({ look }) => Number(Object.hasOwn(READY_SCENES, look));

/** The posters, videos and lessons made for the desk. Each waits for Super Admin's yes. */
const MADE = [
  ...READY_QUOTES.map(madeQuote).sort((a, b) => moves(b) - moves(a)),
  ...READY_FILMS.map(({ film, title, ne }) => ({ id: `film-${film}`, kind: "video", film, column: "Video", title, en: title, ne, ...NOTHING_ASKED, day: "" })),
  ...READY_LESSONS.map(({ film, title, ne, subject }) => ({ id: `lesson-${film}`, kind: "lesson", film, column: subject, title, en: title, ne, ...NOTHING_ASKED, day: "" })),
];
const notChosen = ({ posts }) => MADE.filter(({ id }) => !posts.some((post) => post.id === id));

const plain = (desk) => ({ on: desk.on, perDay: desk.perDay || 1, posts: desk.toObject().posts, readyAdded: [...desk.readyAdded] });
const notAdded = ({ readyAdded }) => READY_POSTS.filter(({ ready }) => !readyAdded.includes(ready));

function screen(desk) {
  const today = nepalDay();
  const { on, perDay, posts } = desk;
  return {
    on,
    perDay,
    today,
    waiting: posts.filter((post) => !wasShown(post, today)),
    shown: posts.filter((post) => wasShown(post, today)).reverse(),
    check: notChosen(desk),
    readyCount: notAdded(desk).length,
  };
}

const load = async () => {
  await connectDB();
  return (await Desk.findById("desk")) || new Desk({ _id: "desk" });
};

/** All of Praavyo Desk, for Super Admin. */
export async function deskForAdmin() {
  return screen(plain(await load()));
}

const changes = {
  switch: (desk, { on }) => {
    desk.on = on === true;
    return desk.on ? "Praavyo Desk is on" : "Praavyo Desk is off";
  },
  pace: (desk, { perDay }) => {
    if (!Number.isInteger(perDay) || perDay < 1 || perDay > MOST_A_DAY) refuse(`Choose 1 to ${MOST_A_DAY} posts a day`);
    desk.perDay = perDay;
    return `${plural(perDay, "post")} a day`;
  },
  addReady: (desk) => {
    const added = notAdded(desk);
    desk.posts.push(...added.map(({ ready, ...post }) => ({ ...post, id: `ready-${ready}`, day: "" })));
    desk.readyAdded.push(...added.map(({ ready }) => ready));
    return `${plural(added.length, "post")} added`;
  },
  // Super Admin's yes to a poster, a video or a lesson, with the words as they are or changed.
  good: (desk, { id, post }) => {
    const made = notChosen(desk).find((one) => one.id === id) || refuse("This one was chosen already", 409);
    desk.posts.push({ ...made, ...(post && made.kind === "poster" ? cleanPoster(post) : {}) });
    return ({ posts, on }) => {
      const { day } = posts.find((one) => one.id === id);
      return !on ? "Added. It waits until the desk is on" : day === nepalDay() ? "Posted. Students see it today" : "Added to Coming";
    };
  },
  save: (desk, { id, post }) => {
    const old = desk.posts.find((one) => one.id === id);
    const kind = old ? kindOf(old) : post?.kind;
    if (["video", "lesson"].includes(kind)) refuse("A video cannot be changed here");
    const clean = kind === "poster" ? cleanPoster(post) : cleanPost(post);
    if (!id) {
      desk.posts.push({ ...clean, id: randomUUID(), day: "" });
      return clean.kind ? "Poster added" : "Post added";
    }
    desk.posts = desk.posts.map((old) => (old.id === id ? { ...old, ...clean } : old));
    return clean.kind ? "Poster saved" : "Post saved";
  },
  remove: (desk, { id }) => {
    desk.posts = desk.posts.filter((post) => post.id !== id);
    return MADE.some((one) => one.id === id) ? "Taken back to To check" : "Deleted";
  },
  move: (desk, { id, to }) => {
    const kind = kindOf(desk.posts.find((post) => post.id === id));
    const same = desk.posts.filter((post) => kindOf(post) === kind);
    desk.posts = [...desk.posts.filter((post) => kindOf(post) !== kind), ...move(same, id, to, nepalDay())];
    return "Moved";
  },
};

/** One change by Super Admin: `action` is a name in `changes`. The days are set again after each. */
export async function changeDesk(body) {
  const change = Object.hasOwn(changes, body?.action) ? changes[body.action] : refuse("Unknown change");
  const saved = await load();
  const desk = plain(saved);
  if (body.id && body.action !== "good" && !desk.posts.some(({ id }) => id === body.id)) refuse("This post is no longer there", 404);
  // First as they stand today, so that a move counts from the right place.
  desk.posts = arrangeAll(desk.posts, nepalDay(), desk.on, desk.perDay);
  const said = change(desk, body);
  desk.posts = arrangeAll(desk.posts, nepalDay(), desk.on, desk.perDay);
  saved.set(desk);
  try {
    await saved.save();
  } catch (error) {
    if (error?.name === "VersionError" || error?.code === 11000) refuse("The desk was changed in another window. Try again.", 409);
    throw error;
  }
  return { message: typeof said === "function" ? said(desk) : said, desk: screen(desk) };
}
