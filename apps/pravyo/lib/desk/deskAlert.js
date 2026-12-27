import Desk from "@pravyo/db/models/Desk";
import PushSubscription from "@pravyo/db/models/PushSubscription";
import { sendAccountPush } from "@pravyo/platform/webPush";
import connectDB from "@/lib/infrastructure/db";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { addDays } from "@/lib/desk/deskPlan";
import { nepalDay, nepalHour } from "@/lib/shared/nepalTime";
import UserSurfaceSeenState from "@/models/UserSurfaceSeenState";

/**
 * Tells students about the day's Praavyo Desk posts: once a day, however many
 * posts there are. The posts come out by their date, so three things call
 * this: the daily job (vercel.json), the first student who opens the Wall, and
 * Super Admin turning the desk on. The first one tells everybody.
 */

export const DESK_SEEN = "student.desk";
const HREF = "/student/school-wall";
// Phones ring only between these hours in Nepal.
const FROM = 7;
const UNTIL = 20;

/** The words of a day's alert, or null when no post stands on that day. */
function alertOf(desk, day) {
  const posts = desk?.on && day ? desk.posts.filter((post) => post.day === day) : [];
  if (!posts.length) return null;
  return {
    id: `desk-${day}`,
    title: posts.length === 1 ? "New post from Praavyo Desk" : `${posts.length} new posts from Praavyo Desk`,
    message: posts.map(({ title }) => title).join("\u00a0\u00b7 "),
  };
}

export const markDeskSeen = (user, seenAt = new Date()) =>
  UserSurfaceSeenState.updateOne({ user, surface: DESK_SEEN }, { $set: { role: "STUDENT", seenAt } }, { upsert: true });

/** Tells every student about today's posts, unless it was done. `reader`: a student who is looking at them now. */
export async function alertStudents({ reader = null } = {}) {
  await connectDB();
  const now = new Date();
  const today = nepalDay(now);
  const hour = nepalHour(now);
  if (hour < FROM || hour >= UNTIL) return { sent: 0 };
  // Only one caller gets the desk back, so nobody is told twice.
  const desk = await Desk.findOneAndUpdate(
    { _id: "desk", on: true, "posts.day": today, alertedDay: { $ne: today } },
    { $set: { alertedDay: today, alertedAt: now } },
    { new: true, timestamps: false }
  ).lean();
  const alert = alertOf(desk, today);
  if (!alert) return { sent: 0 };

  if (reader) await markDeskSeen(reader);
  // Bells that are open now show it at once.
  publishRealtimeEvent("student-notifications", { reason: "desk" });
  // Named one by one, so that students without a school are told too.
  const accountIds = await PushSubscription.find({ accountRole: "STUDENT" }).distinct("account");
  return sendAccountPush(
    { role: "STUDENT", accountIds, excludeIds: reader ? [reader] : [] },
    { notificationId: alert.id, title: alert.title, body: alert.message, href: HREF, schoolId: null }
  );
}

/** The latest alert as one line of a student's bell. A new day takes its place. */
export async function deskNotice(user) {
  const [desk, seen] = await Promise.all([
    Desk.findById("desk").select("on alertedDay alertedAt posts.day posts.title").lean(),
    UserSurfaceSeenState.findOne({ user, surface: DESK_SEEN }).select("seenAt").lean(),
  ]);
  const alert = desk?.alertedDay > addDays(nepalDay(), -7) ? alertOf(desk, desk.alertedDay) : null;
  if (!alert) return null;
  return {
    ...alert,
    noticeType: "DESK",
    storageType: "DESK",
    publishedAt: desk.alertedAt,
    event: null,
    href: HREF,
    isRead: Boolean(seen) && new Date(seen.seenAt) >= new Date(desk.alertedAt),
  };
}
