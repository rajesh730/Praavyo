import mongoose from "mongoose";
import connectDB from "./connect.js";
import SignInEvent from "./models/SignInEvent.js";
import PlatformActivity from "./models/PlatformActivity.js";
import User from "./models/User.js";
import { PLATFORM_ACTIVITY_ACTIONS, activityLabel } from "@pravyo/core/platformActivityActions";

/**
 * Super Admin tracking: sign-ins and the platform activity feed.
 *
 * Tracking must never break the thing being tracked. Every function here
 * swallows its own errors and gives up after WRITE_TIMEOUT_MS, so a slow or
 * failing write cannot fail or noticeably delay a sign-in, an approval or a
 * publish. The write is awaited (not fire-and-forget) because a serverless
 * function may be frozen as soon as the response is sent.
 */
const WRITE_TIMEOUT_MS = 2000;

function withTimeout(promise) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(resolve, WRITE_TIMEOUT_MS)),
  ]);
}

function objectIdOrNull(value) {
  const id = value?._id || value;
  return id && mongoose.Types.ObjectId.isValid(String(id)) ? new mongoose.Types.ObjectId(String(id)) : null;
}

function clip(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Read one header from a Fetch Request, a NextAuth request, or a plain object. */
function header(req, name) {
  const headers = req?.headers;
  if (!headers) return "";
  if (typeof headers.get === "function") return headers.get(name) || "";
  return headers[name] || headers[name.toLowerCase()] || "";
}

export function requestIp(req) {
  return clip(String(header(req, "x-forwarded-for")).split(",")[0] || header(req, "x-real-ip"), 64);
}

/** "Chrome on Android", "Safari on iPhone" — enough to recognise a device on a support call. */
export function describeDevice(userAgent = "") {
  const ua = String(userAgent);
  if (!ua) return "";
  const os =
    /iPhone/i.test(ua) ? "iPhone" :
    /iPad/i.test(ua) ? "iPad" :
    /Android/i.test(ua) ? "Android" :
    /Windows/i.test(ua) ? "Windows" :
    /Mac OS X|Macintosh/i.test(ua) ? "Mac" :
    /CrOS/i.test(ua) ? "Chromebook" :
    /Linux/i.test(ua) ? "Linux" : "";
  const browser =
    /Edg\//i.test(ua) ? "Edge" :
    /OPR\/|Opera/i.test(ua) ? "Opera" :
    /SamsungBrowser/i.test(ua) ? "Samsung Internet" :
    /Firefox|FxiOS/i.test(ua) ? "Firefox" :
    /Chrome|CriOS/i.test(ua) ? "Chrome" :
    /Safari/i.test(ua) ? "Safari" : "";
  if (browser && os) return `${browser} on ${os}`;
  return browser || os || "Other device";
}

/** How the person proved who they are, from the submitted credential fields. */
export function signInMethod(credentials = {}) {
  if (credentials.teacherCard) return "Teacher login card";
  if (credentials.cardToken) return "Guardian login card";
  if (credentials.parentId) return "Parent ID";
  if (credentials.emailedToken) return "Email button";
  return "Password";
}

/**
 * Record one sign-in attempt. `user` is the session user authorize() returned
 * (success), or null with `error` set (failure).
 */
export async function recordSignIn({ user = null, error = null, credentials = {}, req = null } = {}) {
  try {
    const userAgent = clip(header(req, "user-agent"), 400);
    const success = Boolean(user && !error);
    const identifier = clip(
      credentials.email || credentials.parentId || String(credentials.teacherCard || "").split(".")[0] || "",
      160
    );
    const doc = {
      success,
      accountType: success ? clip(user.role, 40) || "UNKNOWN" : "UNKNOWN",
      accountId: success ? objectIdOrNull(user.id) : null,
      name: success ? clip(user.name, 160) : "",
      identifier: identifier || (success ? clip(user.email || user.username, 160) : ""),
      school: success ? objectIdOrNull(user.schoolId) : null,
      schoolName: success ? clip(user.schoolName, 160) : "",
      method: signInMethod(credentials),
      failureReason: success ? "" : clip(error?.message || "Sign-in failed", 240),
      ip: requestIp(req),
      device: describeDevice(userAgent),
      userAgent,
    };
    await withTimeout(
      (async () => {
        await connectDB();
        // A student's school name is not in the session; look it up once.
        if (doc.school && !doc.schoolName) {
          const school = await User.findById(doc.school).select("schoolName").lean();
          doc.schoolName = clip(school?.schoolName, 160);
        }
        await SignInEvent.create(doc);
      })()
    );
  } catch (trackingError) {
    console.error("[tracking] sign-in record failed:", trackingError?.message);
  }
}

/** The actor block for a NextAuth session (or a CAS actor). */
export function actorFrom(sessionOrActor) {
  const user = sessionOrActor?.user || sessionOrActor || {};
  return {
    id: user.id || null,
    role: user.role || "",
    name: user.name || user.email || "",
  };
}

/**
 * Record one platform action for the Super Admin feed.
 *
 *   recordActivity({
 *     action: "SCHOOL_APPROVED",
 *     actor: actorFrom(session),
 *     school: schoolId,                  // id, or { id, name }
 *     target: { type: "School", id, name },
 *     summary: "Approved Green Villege Secondary School",
 *     details: { from: "PENDING", to: "APPROVED" },
 *     req,
 *   });
 */
export async function recordActivity({ action, actor = {}, school = null, target = {}, summary = "", details = null, req = null } = {}) {
  try {
    if (!PLATFORM_ACTIVITY_ACTIONS[action]) {
      console.error("[tracking] unknown activity action:", action);
    }
    const schoolId = objectIdOrNull(school?.id || school);
    await withTimeout(
      (async () => {
        await connectDB();
        let schoolName = clip(school?.name, 160);
        if (schoolId && !schoolName) {
          const row = await User.findById(schoolId).select("schoolName").lean();
          schoolName = clip(row?.schoolName, 160);
        }
        await PlatformActivity.create({
          action,
          summary: clip(summary || activityLabel(action), 400),
          actor: {
            id: objectIdOrNull(actor.id),
            role: clip(actor.role, 40),
            name: clip(actor.name, 160),
          },
          school: schoolId,
          schoolName,
          target: {
            type: clip(target.type, 60),
            id: objectIdOrNull(target.id),
            name: clip(target.name, 200),
          },
          details: details || null,
          ip: requestIp(req),
        });
      })()
    );
  } catch (trackingError) {
    console.error("[tracking] activity record failed:", trackingError?.message);
  }
}
