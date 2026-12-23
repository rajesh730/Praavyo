import mongoose from "mongoose";

/**
 * One entry a student or teacher adds to their own lifelong portfolio: a
 * course, award, job, project, skill and so on. It sits beside the records
 * schools ISSUE (results, certificates, journey), never mixed with them:
 *
 *   SELF_ADDED  written by the owner, not checked by anyone (the default)
 *   VERIFIED    confirmed by a teacher of the owner's school, or by the issuing
 *               organisation through an emailed link
 *
 * Trust is derived from `verification.status`. Changing a verified entry's
 * content clears its verification, so a verifier only ever vouches for the
 * words they saw. The owner keeps the entry for life, whether or not they are
 * still at a school (lifelong mode).
 */
export const PORTFOLIO_KINDS = [
  "COURSE",
  "AWARD",
  "COMPETITION",
  "PROJECT",
  "SKILL",
  "VOLUNTEERING",
  "LEADERSHIP",
  "INTERNSHIP",
  "JOB",
  "EXPERIENCE",
  "OTHER",
];

export const PORTFOLIO_VERIFICATION_STATUSES = ["NONE", "REQUESTED", "VERIFIED", "DECLINED"];
export const PORTFOLIO_VERIFICATION_METHODS = ["", "TEACHER", "ISSUER_EMAIL", "SCHOOL_ADMIN"];

const verificationSchema = new mongoose.Schema(
  {
    status: { type: String, enum: PORTFOLIO_VERIFICATION_STATUSES, default: "NONE" },
    method: { type: String, enum: PORTFOLIO_VERIFICATION_METHODS, default: "" },
    // TEACHER: the teacher asked, at the school the owner studied at.
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null },
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // ISSUER_EMAIL: the organisation's contact; only a hash of the link's
    // secret is stored, and the link expires.
    issuerEmail: { type: String, trim: true, lowercase: true, default: "" },
    issuerName: { type: String, trim: true, maxlength: 120, default: "" },
    tokenHash: { type: String, default: "" },
    tokenExpiresAt: { type: Date, default: null },
    requestedAt: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    // Who confirmed or declined, as shown on the entry ("Gita Rai, Green
    // Villege" or the organisation's name).
    decidedByName: { type: String, trim: true, maxlength: 200, default: "" },
    note: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { _id: false }
);

const PortfolioEntrySchema = new mongoose.Schema(
  {
    ownerType: { type: String, enum: ["STUDENT", "TEACHER"], required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null },
    kind: { type: String, enum: PORTFOLIO_KINDS, default: "OTHER" },
    // For OTHER: what it is, in the owner's words ("Scout camp").
    customKind: { type: String, trim: true, maxlength: 40, default: "" },
    // Added from a Praavyo certificate: what the entry says is read from the
    // certificate (lib/portfolio/portfolioCertificates.js); title, organisation
    // and date here are only the copy made when it was added.
    certificate: { type: mongoose.Schema.Types.ObjectId, ref: "Achievement", default: null },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    organisation: { type: String, trim: true, maxlength: 120, default: "" },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    skills: { type: [String], default: [] },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    link: { type: String, trim: true, maxlength: 300, default: "" },
    videoUrl: { type: String, trim: true, maxlength: 300, default: "" },
    media: [{ type: mongoose.Schema.Types.ObjectId, ref: "MediaAsset" }],
    // Public exposure is always an explicit choice by the owner. The portfolio
    // is private or public as a whole, so all entries of one owner match; it is
    // seen only while the owner's profile is public too.
    visibility: { type: String, enum: ["PRIVATE", "PUBLIC"], default: "PRIVATE" },
    verification: { type: verificationSchema, default: () => ({}) },
    // Removed by the owner. Kept, not erased, like every record on Praavyo.
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PortfolioEntrySchema.index({ student: 1, isDeleted: 1, startDate: -1 });
PortfolioEntrySchema.index({ teacher: 1, isDeleted: 1, startDate: -1 });
PortfolioEntrySchema.index({ student: 1, visibility: 1, isDeleted: 1, startDate: -1 });
PortfolioEntrySchema.index({ teacher: 1, visibility: 1, isDeleted: 1, startDate: -1 });
PortfolioEntrySchema.index({ "verification.teacher": 1, "verification.status": 1 });
PortfolioEntrySchema.index(
  { "verification.tokenHash": 1 },
  { partialFilterExpression: { "verification.tokenHash": { $type: "string", $gt: "" } } }
);

// One certificate, one entry (removed entries do not count).
PortfolioEntrySchema.index(
  { certificate: 1 },
  { unique: true, partialFilterExpression: { certificate: { $type: "objectId" }, isDeleted: false } }
);

// `next dev` keeps the model of an earlier version of this file.
if (mongoose.models.PortfolioEntry && !mongoose.models.PortfolioEntry.schema.path("certificate")) {
  delete mongoose.models.PortfolioEntry;
}

export default mongoose.models.PortfolioEntry ||
  mongoose.model("PortfolioEntry", PortfolioEntrySchema);
