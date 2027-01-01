import mongoose from "mongoose";
import User from "@/models/User";
import Feedback from "@/models/Feedback";
import SchoolSupportCase from "@/models/SchoolSupportCase";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import SiteVisit from "@pravyo/db/models/SiteVisit";
import { APIError } from "@/lib/infrastructure/apiResponse";

const invalid = (message, status = 400) => { throw new APIError(message, status, status === 404 ? "NOT_FOUND" : status === 409 ? "CONFLICT" : "VALIDATION_ERROR"); };
const validId = (id) => /^[a-f\d]{24}$/i.test(String(id || ""));
async function schoolId(value) {
  if (!validId(value)) invalid("School not found", 404);
  const school = await User.findOne({ _id: value, role: "SCHOOL_ADMIN" }).select("_id").lean();
  if (!school) invalid("School not found", 404);
  return school._id;
}

/** Counts are school-linked evidence, not a claim that no unlinked attempts exist. */
export async function schoolSupportSummary(now = new Date()) {
  const [signins, visits, cases, feedback] = await Promise.all([
    SignInEvent.aggregate([{ $match: { school: { $ne: null }, accountType: "SCHOOL_ADMIN", success: true } }, { $group: { _id: "$school", lastSignIn: { $max: "$createdAt" } } }]),
    SiteVisit.aggregate([{ $match: { school: { $ne: null }, lastSeenAt: { $gte: new Date(now.getTime() - 30 * 86400000) } } }, { $group: { _id: "$school", lastActivity: { $max: "$lastSeenAt" } } }]),
    SchoolSupportCase.aggregate([{ $match: { status: { $in: ["OPEN", "IN_PROGRESS"] } } }, { $group: { _id: "$school", count: { $sum: 1 } } }]),
    Feedback.aggregate([{ $match: { school: { $ne: null }, recipient: { $ne: "SCHOOL" }, submitterRole: "SCHOOL_ADMIN", status: "NEW" } }, { $group: { _id: "$school", count: { $sum: 1 } } }]),
  ]);
  const output = {};
  for (const [items, key] of [[signins, "signins"], [visits, "visits"], [cases, "cases"], [feedback, "feedback"]]) {
    for (const row of items) { const id = String(row._id); output[id] ||= {}; output[id][key] = row; }
  }
  for (const item of Object.values(output)) if (item.visits?.lastActivity) item.visits.recent = new Date(item.visits.lastActivity).getTime() >= now.getTime() - 300000;
  return output;
}
export async function schoolSupportDetail(id) {
  const school = await schoolId(id);
  const [cases, feedback] = await Promise.all([
    SchoolSupportCase.find({ school }).sort({ updatedAt: -1 }).limit(100).lean(),
    Feedback.find({ school, recipient: { $ne: "SCHOOL" }, submitterRole: "SCHOOL_ADMIN" }).select("title type status createdAt").sort({ createdAt: -1 }).limit(20).lean(),
  ]);
  return { cases, feedback };
}
function inputOf(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) invalid("Enter support details");
  for (const key of ["title", "notes", "owner", "status", "followUp"]) if (body[key] != null && typeof body[key] !== "string") invalid("Invalid support details");
  const title = (body.title || "").trim(), notes = (body.notes || "").trim(), owner = (body.owner || "").trim(), status = body.status || "OPEN", followUp = body.followUp || "";
  if (!title || title.length > 160 || notes.length > 3000 || owner.length > 100 || !["OPEN", "IN_PROGRESS", "RESOLVED"].includes(status)) invalid("Check the support details");
  if (followUp && (!/^\d{4}-\d{2}-\d{2}$/.test(followUp) || Number.isNaN(Date.parse(followUp)) || new Date(followUp).toISOString().slice(0, 10) !== followUp)) invalid("Choose a valid follow-up date");
  return { title, notes, owner, status, followUp };
}
export async function createSupportCase(id, body, actor) {
  const school = await schoolId(id);
  return SchoolSupportCase.create({ ...inputOf(body), school, updatedBy: actor });
}
export async function updateSupportCase(id, caseId, body, actor) {
  const school = await schoolId(id);
  if (!validId(caseId)) invalid("Support item not found", 404);
  if (!Number.isSafeInteger(body?.revision) || body.revision < 0) invalid("Reload this item before saving");
  const updated = await SchoolSupportCase.findOneAndUpdate({ _id: new mongoose.Types.ObjectId(caseId), school, revision: body.revision }, { $set: { ...inputOf(body), updatedBy: actor }, $inc: { revision: 1 } }, { new: true, runValidators: true }).lean();
  if (!updated) invalid("This item changed or is unavailable. Reload and try again.", 409);
  return updated;
}
