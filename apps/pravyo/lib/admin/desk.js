import { randomUUID } from "crypto";
import Desk from "@pravyo/db/models/Desk";
import connectDB from "@/lib/infrastructure/db";
import { DESK_COLUMNS, MOST_A_DAY, arrange, move, wasShown } from "@/lib/desk/deskPlan";
import { READY_POSTS } from "@/lib/desk/readyPosts";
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
  save: (desk, { id, post }) => {
    const clean = cleanPost(post);
    if (!id) {
      desk.posts.push({ ...clean, id: randomUUID(), day: "" });
      return "Post added";
    }
    desk.posts = desk.posts.map((old) => (old.id === id ? { ...old, ...clean } : old));
    return "Post saved";
  },
  remove: (desk, { id }) => {
    desk.posts = desk.posts.filter((post) => post.id !== id);
    return "Post deleted";
  },
  move: (desk, { id, to }) => {
    desk.posts = move(desk.posts, id, to, nepalDay());
    return "Post moved";
  },
};

/** One change by Super Admin: `action` is a name in `changes`. The days are set again after each. */
export async function changeDesk(body) {
  const change = Object.hasOwn(changes, body?.action) ? changes[body.action] : refuse("Unknown change");
  const saved = await load();
  const desk = plain(saved);
  if (body.id && !desk.posts.some(({ id }) => id === body.id)) refuse("This post is no longer there", 404);
  // First as they stand today, so that a move counts from the right place.
  desk.posts = arrange(desk.posts, nepalDay(), desk.on, desk.perDay);
  const message = change(desk, body);
  desk.posts = arrange(desk.posts, nepalDay(), desk.on, desk.perDay);
  saved.set(desk);
  try {
    await saved.save();
  } catch (error) {
    if (error?.name === "VersionError" || error?.code === 11000) refuse("The desk was changed in another window. Try again.", 409);
    throw error;
  }
  return { message, desk: screen(desk) };
}
