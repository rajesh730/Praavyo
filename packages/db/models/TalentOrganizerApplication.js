import mongoose from "mongoose";

const TalentOrganizerApplicationSchema = new mongoose.Schema({
  organizationName: { type: String, required: true, trim: true, maxlength: 160 },
  organizationType: { type: String, required: true, trim: true, maxlength: 80 },
  contactName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 180 },
  phone: { type: String, required: true, trim: true, maxlength: 40 },
  district: { type: String, required: true, trim: true, maxlength: 80 },
  purpose: { type: String, required: true, trim: true, maxlength: 800 },
  interests: [{ category: { type: String, required: true, trim: true }, item: { type: String, required: true, trim: true } }],
  // Optional by policy: a small club may not have a website or formal
  // registration document, so neither is a gate for submitting an application.
  website: { type: String, trim: true, maxlength: 300, default: "" },
  evidenceUrl: { type: String, trim: true, maxlength: 300, default: "" },
  // Private until the organisation is approved (lib/media/applicationLogo.js).
  logoAsset: { type: mongoose.Schema.Types.ObjectId, ref: "MediaAsset", default: null },
  status: { type: String, enum: ["PENDING", "APPROVED", "DECLINED"], default: "PENDING", index: true },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  approvedOrganizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewNote: { type: String, trim: true, maxlength: 500, default: "" },
}, { timestamps: true });

TalentOrganizerApplicationSchema.index({ email: 1, status: 1, createdAt: -1 });
TalentOrganizerApplicationSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.TalentOrganizerApplication || mongoose.model("TalentOrganizerApplication", TalentOrganizerApplicationSchema);

