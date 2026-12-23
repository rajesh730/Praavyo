import mongoose from "mongoose";

/**
 * The one-time code an independent student gives their school, so the school
 * can connect their account. One per student: a new code replaces the old one.
 * Only the hash is kept, and MongoDB removes expired codes (TTL index): they
 * are short-lived keys, not records.
 * Design: docs/product/independent-student-accounts.md
 */
const StudentConnectCodeSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true },
    codeHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

StudentConnectCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.StudentConnectCode ||
  mongoose.model("StudentConnectCode", StudentConnectCodeSchema);
