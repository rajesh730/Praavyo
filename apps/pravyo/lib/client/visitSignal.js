
/** Shorter than the five minutes someone counts as online (lib/admin/platformUpdate.js). */
export const SIGNAL_EVERY_MS = 4 * 60 * 1000;

const VISITOR_KEY = "praavyo-visitor";
const OWNER_KEY = "praavyo-not-counted";
const KEEP_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * This browser's random number, the same for a year so that someone who comes
 * every day is one visitor, or null when it is not counted: a
 * browser that keeps nothing, or one Super Admin uses (also after signing out).
 */
export function visitorNumber(role, storage, now = Date.now()) {
  try {
    if (role === "SUPER_ADMIN") storage.setItem(OWNER_KEY, "1");
    if (role === "SUPER_ADMIN" || (!role && storage.getItem(OWNER_KEY))) return null;
    const [since, kept] = (storage.getItem(VISITOR_KEY) || "").split(" ");
    if (kept && now - Number(since) < KEEP_MS) return kept;
    const visitor = crypto.randomUUID();
    storage.setItem(VISITOR_KEY, `${now} ${visitor}`);
    return visitor;
  } catch {
    return null;
  }
}
