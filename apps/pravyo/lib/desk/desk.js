import Desk from "@pravyo/db/models/Desk";
import connectDB from "@/lib/infrastructure/db";
import { allOpen, kindOf, library, momentNow, onWall } from "@/lib/desk/deskPlan";

const load = async () => {
  await connectDB();
  return Desk.findById("desk").lean();
};

/** The Praavyo Desk posts of the last 24 hours, for the Wall and the home page. None while the desk is off. */
export const deskPosts = async () => onWall(await load(), momentNow());

/** What Learn keeps, by section. `film`: the lesson of a shared link. */
export const deskLibrary = async (film) => library(await load(), momentNow(), film);

/** Every lesson readers may open, for their public pages. */
export const deskLessons = async () =>
  allOpen(await load(), momentNow()).filter((post) => kindOf(post) === "lesson").map(({ id, film, column, title, ne }) => ({ id, film, subject: column, title, ne }));

/** The post a student chose to write about, once readers can see it. */
export async function deskIdea(id) {
  const post = id ? allOpen(await load(), momentNow()).find((one) => one.id === id && kindOf(one) === "post") : null;
  return post ? { title: post.title, task: post.task } : null;
}
