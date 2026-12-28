import mongoose from "mongoose";
import SiteVisit from "@pravyo/db/models/SiteVisit";
import { nepalDay } from "@/lib/shared/nepalTime";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|monitor/i;
const VISITOR = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const MOST_PAGES = 100;

let indexes = null;
/** `autoIndex` is off; the unique index is what keeps one row a device a day. */
function ensureIndexes() {
  indexes ||= SiteVisit.createIndexes().catch((error) => {
    console.error("[visits] index build failed:", error.message);
    indexes = null;
  });
  return indexes;
}

/**
 * What to store for one signal of an open screen, or null for what is never
 * counted: Super Admin, robots, and anything that is not our own signal.
 * `token`: the content of the sign-in cookie, or null.
 */
export function visitOf({ body, token, userAgent }) {
  const visitor = String(body?.visitor || "");
  if (!VISITOR.test(visitor) || !userAgent || BOT.test(userAgent)) return null;
  const signedIn = token?.id && token.role && !token.error ? token : null;
  if (signedIn?.role === "SUPER_ADMIN") return null;
  // Someone who left their school is not that school being active.
  const school = signedIn && !signedIn.lifelong && !signedIn.independent ? signedIn.schoolId : null;
  return {
    visitor,
    account: signedIn ? String(signedIn.id) : null,
    role: signedIn?.role || "",
    school: school ? String(school) : null,
    app: body.app === true,
    phone: /Android|iPhone|iPad|Mobile/i.test(userAgent),
    pages: Math.min(Math.max(Math.trunc(Number(body.pages)) || 0, 0), MOST_PAGES),
  };
}

const objectId = (value) => (value ? new mongoose.Types.ObjectId(value) : null);

export async function recordVisit({ visitor, account, school, role, phone, app = false, pages }, now = new Date()) {
  await ensureIndexes();
  const save = () => SiteVisit.updateOne(
    { day: nepalDay(now), visitor, account: objectId(account), school: objectId(school) },
    { $set: { role, phone, lastSeenAt: now }, $max: { app }, $inc: { pages } },
    { upsert: true }
  );
  try {
    await save();
  } catch (error) {
    // Two tabs opening at once both try to be the first of the day.
    if (error?.code !== 11000) throw error;
    await save();
  }
}
