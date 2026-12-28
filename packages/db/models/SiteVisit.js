import mongoose from "mongoose";

const id = mongoose.Schema.Types.ObjectId;

/** How long a day is kept: this year and the one before, to compare them. */
export const KEEP_VISIT_DAYS = 800;

/**
 * One device on one Nepal day, once for each account it used and once more
 * while nobody was signed in. Only numbers are ever read from it (Super Admin,
 * Updates). No name, address or IP: `visitor` is a random number the browser
 * makes up and keeps for a year. Written only by lib/visits/recordVisit.js.
 */
const SiteVisitSchema = new mongoose.Schema({
  // YYYY-MM-DD in Nepal.
  day: { type: String, required: true },
  visitor: { type: String, required: true },
  // Empty while nobody was signed in. Super Admin is never recorded.
  account: { type: id, default: null },
  role: { type: String, default: "" },
  // The school a school admin, teacher or student was working in.
  school: { type: id, ref: "User", default: null },
  phone: { type: Boolean, default: false },
  // Opened from the installed app at least once that day, or installed on it.
  app: { type: Boolean, default: false },
  pages: { type: Number, default: 0 },
  lastSeenAt: { type: Date, required: true },
});

SiteVisitSchema.index({ day: 1, visitor: 1, account: 1, school: 1 }, { unique: true });
SiteVisitSchema.index({ lastSeenAt: 1 }, { expireAfterSeconds: KEEP_VISIT_DAYS * 24 * 60 * 60 });

export default mongoose.models.SiteVisit || mongoose.model("SiteVisit", SiteVisitSchema);
