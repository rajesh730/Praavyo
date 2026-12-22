import mongoose from "mongoose";

const TalentDiscoveryRequestSchema = new mongoose.Schema({
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  opportunity: { type: mongoose.Schema.Types.ObjectId, ref: "TalentOpportunity", default: null, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  profile: { type: mongoose.Schema.Types.ObjectId, ref: "StudentTalentProfile", required: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  category: { type: String, required: true, trim: true, maxlength: 40 },
  item: { type: String, required: true, trim: true, maxlength: 100 },
  opportunityTitle: { type: String, required: true, trim: true, maxlength: 140 },
  message: { type: String, trim: true, maxlength: 800, default: "" },
  status: { type: String, enum: ["PENDING_ADMIN", "REJECTED", "PENDING_SCHOOL", "PENDING_STUDENT", "ACCEPTED", "DECLINED", "WITHDRAWN"], default: "PENDING_SCHOOL" },
  schoolDecision: { type: String, enum: ["PENDING", "APPROVED", "DECLINED"], default: "PENDING" },
  schoolDecidedAt: { type: Date, default: null },
  schoolDecidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  studentDecisionAt: { type: Date, default: null },
  acceptedAt: { type: Date, default: null },
  // An introduction request goes to Praavyo first (PENDING_ADMIN). REJECTED is
  // Praavyo's decision; DECLINED is the school's or the student's.
  reviewReason: { type: String, default: "", trim: true, maxlength: 500 },
  reviewedAt: { type: Date, default: null },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });

TalentDiscoveryRequestSchema.index({ organizer: 1, createdAt: -1 });
TalentDiscoveryRequestSchema.index({ school: 1, status: 1, createdAt: -1 });
TalentDiscoveryRequestSchema.index({ student: 1, status: 1, createdAt: -1 });
TalentDiscoveryRequestSchema.index({ profile: 1, organizer: 1, status: 1 });

// See models/Training.js: drop a copy cached before reviews existed.
if (mongoose.models.TalentDiscoveryRequest && !mongoose.models.TalentDiscoveryRequest.schema.path("reviewReason")) {
  delete mongoose.models.TalentDiscoveryRequest;
}

export default mongoose.models.TalentDiscoveryRequest || mongoose.model("TalentDiscoveryRequest", TalentDiscoveryRequestSchema);
