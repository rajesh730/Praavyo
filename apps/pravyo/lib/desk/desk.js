import Desk from "@pravyo/db/models/Desk";
import connectDB from "@/lib/infrastructure/db";
import { shownNow } from "@/lib/desk/deskPlan";
import { nepalDay } from "@/lib/shared/nepalTime";

/** Today's Praavyo Desk post for readers, or null when there is none or the desk is off. */
export async function deskToday() {
  await connectDB();
  return shownNow(await Desk.findById("desk").lean(), nepalDay());
}

/** The post a student chose to write about, once readers can see it. */
export async function deskIdea(id) {
  const post = id ? await deskToday() : null;
  return post?.id === id ? { title: post.title, task: post.task } : null;
}
