import mongoose from "mongoose";
import { actorFrom, recordActivity } from "@pravyo/db/platformTracking";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { shortPlace } from "@/lib/location/schoolPlace";
import { inScoreOrder } from "@/lib/schools/schoolScore";
import { loadSchoolScores } from "@/lib/schools/schoolScoreFacts";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import User from "@/models/User";

/** Every active school by its points: { ranked, hidden, unlisted }. Unlisted: without a public page. */
export async function spotlightForAdmin() {
  const [schools, profiles] = await Promise.all([
    User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } }).select("schoolName schoolLocation province district municipality").lean(),
    SchoolShowcaseProfile.find({ visibility: "PUBLIC" }).select("school hiddenFromHome").lean(),
  ]);
  const scores = await loadSchoolScores(schools.map(({ _id }) => _id));
  const profileOf = new Map(profiles.map((profile) => [String(profile.school), profile]));
  const rows = inScoreOrder(schools.map((school) => ({ id: String(school._id), name: (school.schoolName || "School").trim(), place: shortPlace(school), score: scores.get(String(school._id)) })))
    .map(({ id, name, place, score: { points, parts } }) => ({ id, name, place, points, parts }));
  return {
    ranked: rows.filter(({ id }) => profileOf.has(id) && !profileOf.get(id).hiddenFromHome),
    hidden: rows.filter(({ id }) => profileOf.get(id)?.hiddenFromHome),
    unlisted: rows.filter(({ id }) => !profileOf.has(id)),
  };
}

/** Takes a school off the home page, or lets it back in at the place its points give. */
export async function setHiddenFromHome({ body, session, request }) {
  const { schoolId, hidden } = body || {};
  if (!mongoose.isValidObjectId(schoolId) || typeof hidden !== "boolean") throw new APIError("School not found", 404, "NOT_FOUND");
  const profile = await SchoolShowcaseProfile.findOneAndUpdate(
    { school: schoolId, visibility: "PUBLIC" },
    hidden ? { $set: { hiddenFromHome: true } } : { $unset: { hiddenFromHome: 1 } },
    // Not the school's own change, so its page is not newer for it.
    { new: true, timestamps: false }
  ).select("school").populate("school", "schoolName").lean();
  if (!profile?.school) throw new APIError("School not found", 404, "NOT_FOUND");
  const name = (profile.school.schoolName || "School").trim();
  await recordActivity({
    action: hidden ? "SPOTLIGHT_HIDDEN" : "SPOTLIGHT_SHOWN",
    actor: actorFrom(session),
    school: profile.school._id,
    target: { type: "User", id: profile.school._id, name },
    summary: hidden ? `Took ${name} off the home page` : `Let ${name} on the home page again`,
    req: request,
  });
  return hidden ? `${name} is off the home page` : `${name} can be on the home page again`;
}
