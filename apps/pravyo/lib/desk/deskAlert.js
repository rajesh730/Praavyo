import Desk from "@pravyo/db/models/Desk";
import PushSubscription from "@pravyo/db/models/PushSubscription";
import { sendAccountPush } from "@pravyo/platform/webPush";
import connectDB from "@/lib/infrastructure/db";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { addDays, isOut, kindOf, momentNow, withHours } from "@/lib/desk/deskPlan";
import { nepalDay, nepalHour } from "@/lib/shared/nepalTime";
import { plural } from "@/lib/shared/plural";
import UserSurfaceSeenState from "@/models/UserSurfaceSeenState";

/**
 * Tells students and schools what Praavyo Desk put out: each thing once, and
 * things that come out together in one alert. Called by the daily jobs
 * (vercel.json), by the first student who opens the Wall, and after every
 * change by Super Admin. What is still untold at night is told in the morning.
 */

export const DESK_SEEN = "student.desk";
const SURFACES = { STUDENT: DESK_SEEN, SCHOOL_ADMIN: "school.desk" };
// Phones ring only between these hours in Nepal.
const FROM = 7;
const UNTIL = 20;

const DAY = 86400000;
/** After a day on the Wall it is in Learn. A school has both on one page. */
const hrefOf = (role, isOld = false) => (role === "SCHOOL_ADMIN" ? "/school/desk" : isOld ? "/student/learn" : "/student/school-wall");

/** The words of one alert about these posts. */
function wordsOf(posts) {
  const name = posts.every((post) => kindOf(post) === "lesson") ? "lesson" : "post";
  return {
    title: `${posts.length === 1 ? `New ${name}` : plural(posts.length, `new ${name}`)} from Praavyo Desk`,
    message: posts.map(({ title }) => title).join("\u00a0\u00b7 "),
  };
}

/** What was told already. Before 2026-12-27 only the day was kept, and a poster or film added later that day rang nobody. */
const toldOf = ({ told, alertedDay, posts }) =>
  told || posts.filter((post) => post.day && (post.day < alertedDay || (post.day === alertedDay && kindOf(post) === "post"))).map(({ id }) => id);

export const markDeskSeen = (user, seenAt = new Date(), role = "STUDENT") =>
  UserSurfaceSeenState.updateOne({ user, surface: SURFACES[role] }, { $set: { role, seenAt } }, { upsert: true });

/** Takes what nobody was told about yet, so that no other caller tells it too. */
async function takeNews(now) {
  const today = nepalDay(now);
  // Another caller can be first: then look again, as something may be left.
  for (let turn = 0; turn < 4; turn += 1) {
    const desk = await Desk.findById("desk").select("on posts told alertedDay alertedAt").lean();
    if (!desk?.on) return [];
    const told = toldOf(desk);
    // Yesterday's too: it may have come out after the last quiet hour began.
    const news = withHours(desk.posts).filter((post) => isOut(post, momentNow(now)) && post.day >= addDays(today, -1) && !told.includes(post.id));
    if (!news.length) return [];
    const ids = news.map(({ id }) => id);
    const taken = await Desk.updateOne(
      { _id: "desk", on: true, alertedAt: desk.alertedAt || null },
      { $set: { told: [...told, ...ids], alertedIds: ids, alertedAt: now } },
      { timestamps: false }
    );
    if (taken.modifiedCount) return news;
  }
  return [];
}

/** Tells every student and school about what is new, if anything is. `reader`: a student who is looking at it now. */
export async function alertDeskReaders({ reader = null } = {}) {
  const now = new Date();
  const hour = nepalHour(now);
  if (hour < FROM || hour >= UNTIL) return;
  await connectDB();
  const news = await takeNews(now);
  if (!news.length) return;

  if (reader) await markDeskSeen(reader);
  // Bells that are open now show it at once.
  publishRealtimeEvent("student-notifications", { reason: "desk" });
  publishRealtimeEvent("school-notifications", { kind: "desk" });
  const { title, message } = wordsOf(news);
  const delivery = (role) => ({ notificationId: `desk-${now.getTime()}`, title, body: message, href: hrefOf(role), schoolId: null });
  // Students are named one by one, so that those without a school are told too.
  const accountIds = await PushSubscription.find({ accountRole: "STUDENT" }).distinct("account");
  await Promise.all([
    sendAccountPush({ role: "STUDENT", accountIds, excludeIds: reader ? [reader] : [] }, delivery("STUDENT")),
    sendAccountPush({ role: "SCHOOL_ADMIN" }, delivery("SCHOOL_ADMIN")),
  ]);
}

/** The latest alert as one line of a student's or a school's bell. The next one takes its place. */
export async function deskNotice(user, role = "STUDENT") {
  const [desk, seen] = await Promise.all([
    Desk.findById("desk").select("on alertedIds alertedAt posts.id posts.kind posts.title").lean(),
    UserSurfaceSeenState.findOne({ user, surface: SURFACES[role] }).select("seenAt").lean(),
  ]);
  const at = desk?.on && desk.alertedAt ? new Date(desk.alertedAt) : null;
  if (!at || at < Date.now() - 7 * DAY) return null;
  const posts = desk.posts.filter(({ id }) => desk.alertedIds?.includes(id));
  if (!posts.length) return null;
  const { title, message } = wordsOf(posts);
  return {
    id: `desk-${at.getTime()}`,
    title,
    message,
    noticeType: "DESK",
    storageType: "DESK",
    publishedAt: at,
    event: null,
    href: hrefOf(role, at < Date.now() - DAY),
    isRead: Boolean(seen) && new Date(seen.seenAt) >= at,
  };
}
