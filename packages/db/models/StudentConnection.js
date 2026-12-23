import mongoose from "mongoose";

const id = mongoose.Schema.Types.ObjectId;

/**
 * A school connected an independent student's account. Kept for good: it says
 * exactly what changed, so support can reverse a wrong connection.
 *
 *   JOINED  the student was not in the school's list; the same record joined it
 *   MERGED  the school already had a record; `mergedStudent` moved into it
 */
const StudentConnectionSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["JOINED", "MERGED"], required: true },
    school: { type: id, ref: "User", required: true },
    // The record the student uses from now on.
    student: { type: id, ref: "Student", required: true },
    mergedStudent: { type: id, ref: "Student", default: null },
    connectedBy: { type: id, ref: "User", required: true },
    // Field values just before, so they can be put back. They include password
    // hashes, so they are never read by default.
    before: { type: mongoose.Schema.Types.Mixed, default: {}, select: false },
    // Ids of the records that moved: { PortfolioEntry: [...], ... }.
    moved: { type: mongoose.Schema.Types.Mixed, default: {} },
    // Events both records had joined. Never guessed: Super Admin decides.
    clashEvents: [{ type: id, ref: "Event" }],
  },
  { timestamps: true }
);

StudentConnectionSchema.index({ student: 1 });
StudentConnectionSchema.index({ mergedStudent: 1 });
StudentConnectionSchema.index({ school: 1, createdAt: -1 });

export default mongoose.models.StudentConnection ||
  mongoose.model("StudentConnection", StudentConnectionSchema);
