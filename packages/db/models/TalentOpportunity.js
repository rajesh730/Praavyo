import mongoose from "mongoose";

const targetingSchema = new mongoose.Schema(
  {
    reachType: {
      type: String,
      enum: ["NATIONWIDE", "PROVINCE", "DISTRICT", "MUNICIPALITY", "SELECTED_SCHOOLS"],
      default: "NATIONWIDE",
    },
    province: { type: String, trim: true, maxlength: 120, default: "" },
    district: { type: String, trim: true, maxlength: 120, default: "" },
    municipality: { type: String, trim: true, maxlength: 120, default: "" },
    selectedSchools: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { _id: false }
);

const TalentOpportunitySchema = new mongoose.Schema(
  {
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    opportunityType: {
      type: String,
      enum: ["TALENT_REQUEST", "AUDITION", "SCHOLARSHIP", "WORKSHOP", "OTHER"],
      default: "TALENT_REQUEST",
    },
    category: { type: String, required: true, trim: true, maxlength: 40 },
    talent: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 1600 },
    targeting: { type: targetingSchema, default: () => ({}) },
    eligibleGrades: { type: [String], default: [] },
    registrationDeadline: { type: Date, default: null },
    eventDate: { type: Date, default: null },
    status: {
      type: String,
      // PENDING → Praavyo approves (PUBLISHED: schools are told) or rejects
      // with a reason (REJECTED: the organisation can correct and resend).
      enum: ["PENDING", "REJECTED", "PUBLISHED", "CLOSED"],
      default: "PENDING",
      index: true,
    },
    publishedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    reviewReason: { type: String, default: "", trim: true, maxlength: 500 },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TalentOpportunitySchema.index({ organizer: 1, createdAt: -1 });
TalentOpportunitySchema.index({ status: 1, "targeting.reachType": 1, registrationDeadline: 1 });

// See models/Training.js: drop a copy cached before reviews existed.
if (mongoose.models.TalentOpportunity && !mongoose.models.TalentOpportunity.schema.path("reviewReason")) {
  delete mongoose.models.TalentOpportunity;
}

export default mongoose.models.TalentOpportunity ||
  mongoose.model("TalentOpportunity", TalentOpportunitySchema);
