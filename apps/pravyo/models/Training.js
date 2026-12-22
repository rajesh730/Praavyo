import mongoose from "mongoose";

/**
 * A training Praavyo runs at schools — "AI Development Course", "Canva 5-Day
 * Training" — as opposed to a competition. No rounds, scores or results.
 *
 *   Praavyo creates it (DRAFT) → publishes it (PUBLISHED: schools register)
 *   → each school registers its participants (TrainingRegistration)
 *   → Praavyo trains at that school, in person, and marks that school's
 *     registration completed → every registered participant gets a
 *     participation certificate carrying the Praavyo and school logos.
 *
 * An approved organisation can offer a training too (ownerType ORGANIZER):
 *
 *   it submits it (PENDING) → Praavyo approves (PUBLISHED: only the schools it
 *   chose are told) or rejects it with a reason (REJECTED: it can correct and
 *   resend) → from there it runs exactly like a Praavyo training, with the
 *   organisation in Praavyo's place, and its logo leads the certificates.
 *
 * Only PUBLISHED and CLOSED are ever visible outside the owner and Praavyo.
 *
 * A training is for students OR for teachers, never both: the school then
 * registers students (whole school, some grades or chosen students) or
 * teachers. Completion is per school, because Praavyo visits each school.
 */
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

const TrainingSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: "", trim: true, maxlength: 3000 },
    audience: { type: String, enum: ["STUDENTS", "TEACHERS"], required: true },
    // Student trainings only: the grades a school may register. Empty = all.
    grades: { type: [String], default: [] },
    // Free text printed on the certificate, e.g. "5 days" or "3 hours".
    duration: { type: String, default: "", trim: true, maxlength: 60 },
    // Optional last day schools can register or change their list.
    registrationDeadline: { type: Date, default: null },
    status: {
      type: String,
      enum: ["DRAFT", "PENDING", "REJECTED", "PUBLISHED", "CLOSED"],
      default: "DRAFT",
    },
    publishedAt: { type: Date, default: null },
    // Who runs it. Trainings from before organisations could offer them have
    // no value and are Praavyo's.
    ownerType: { type: String, enum: ["PLATFORM", "ORGANIZER"], default: "PLATFORM" },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    // Organisation trainings only: which schools hear about it.
    targeting: { type: targetingSchema, default: () => ({}) },
    submittedAt: { type: Date, default: null },
    reviewReason: { type: String, default: "", trim: true, maxlength: 500 },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

TrainingSchema.index({ status: 1, createdAt: -1 });
TrainingSchema.index({ organizer: 1, createdAt: -1 });

// A dev server that loaded the model before organisations could own a training
// keeps that copy across hot reloads; register it afresh.
if (mongoose.models.Training && !mongoose.models.Training.schema.path("ownerType")) {
  delete mongoose.models.Training;
}

export default mongoose.models.Training || mongoose.model("Training", TrainingSchema);
