import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { after } from "next/server";
import Fault from "@pravyo/db/models/Fault";
import connectDB from "@/lib/infrastructure/db";
import { cleanFault, cleanPath } from "@/lib/faults/faultText";

// Only the live site writes faults: development uses the same database.
const recording = () => process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
const saving = new AsyncLocalStorage();
const TIME_LIMIT_MS = 3000;

/** Keep one fault. It never throws and never waits long: the work it happened in comes first. */
export async function recordFault({ kind, where = "", message, detail = "", about = "" }) {
  if (!recording()) return;
  const fault = { kind, where: cleanFault(where, 160), message: cleanFault(message) || "No message", detail: cleanFault(detail, 1200), about: String(about).slice(0, 200) };
  const _id = createHash("sha1").update([kind, fault.where, fault.message, fault.about].join("|")).digest("hex");
  const now = new Date();
  const save = async () => {
    await connectDB();
    await Fault.updateOne({ _id }, { $set: { ...fault, lastAt: now, fixedAt: null }, $setOnInsert: { firstAt: now }, $inc: { count: 1 } }, { upsert: true });
  };
  let timer;
  try {
    await saving.run(true, () => Promise.race([save(), new Promise((resolve) => { timer = setTimeout(resolve, TIME_LIMIT_MS); })]));
  } catch (error) {
    console.warn("A fault could not be saved:", error?.message);
  } finally {
    clearTimeout(timer);
  }
}

const trace = (error) => String(error?.stack || "").split("\n").filter((line) => /^\s+at /.test(line)).slice(0, 5).map((line) => line.trim()).join("\n");
const named = (error) => `${error?.name || "Error"}: ${error?.message || error}`;

/**
 * Nearly every route catches its own errors and logs them as
 * console.error("GET /api/… error:", error). Listening there reaches them all.
 * An email that did not leave comes from lib/infrastructure/emailService.js.
 * What Next.js logs by itself comes through recordRequestError instead.
 */
export function watchServerErrors() {
  if (!recording() || console.error.watched) return;
  globalThis.praavyoEmailFailed = (message, to) => recordFault({ kind: "EMAIL", message, about: to });
  const log = console.error;
  console.error = (...parts) => {
    log(...parts);
    const [label, ...rest] = parts;
    const error = rest.find((part) => part?.stack && part?.message);
    if (typeof label !== "string" || /^\s*⨯/.test(label) || !error || saving.getStore()) return;
    const save = () => recordFault({ kind: "SERVER", where: label.replace(/https?:\/\/[^/\s]+/g, "").replace(/\?\S*/g, "").replace(/( error| failed)?:?\s*$/i, ""), message: named(error), detail: trace(error) });
    // On the server the answer may end the work, so it is saved right after it.
    try { after(save); } catch { void save(); }
  };
  console.error.watched = true;
}

/** An error no route caught (instrumentation.js). */
export const recordRequestError = (error, request, context) =>
  recordFault({ kind: "SERVER", where: `${request?.method || ""} ${context?.routePath || cleanPath(request?.path)}`.trim(), message: named(error), detail: trace(error) });
