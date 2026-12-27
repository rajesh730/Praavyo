import Desk from "@pravyo/db/models/Desk";
import connectDB from "@/lib/infrastructure/db";
import { kindOf, lessonsOf, readersSee } from "@/lib/desk/deskPlan";
import { nepalDay } from "@/lib/shared/nepalTime";

/** The Praavyo Desk posts of the last days for readers, newest first. None while the desk is off. */
export async function deskPosts() {
  await connectDB();
  return readersSee(await Desk.findById("desk").lean(), nepalDay());
}

/** The lessons on the student's Learn screen. */
export async function deskLessons() {
  await connectDB();
  return lessonsOf(await Desk.findById("desk").lean(), nepalDay());
}

/** The post a student chose to write about, once readers can see it. */
export async function deskIdea(id) {
  const post = id ? (await deskPosts()).find((one) => one.id === id && kindOf(one) === "post") : null;
  return post ? { title: post.title, task: post.task } : null;
}
