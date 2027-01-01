import mongoose from "mongoose";

/**
 * "kiran-4821": the short ID students give each other to be found. The _id is
 * that ID without the hyphen, so no two students can ever get the same one.
 * It is never a way to sign in; the sign-in ID (platformStudentId) stays private.
 */
const ProfileIdSchema = new mongoose.Schema(
  {
    _id: { type: String },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export default mongoose.models.ProfileId || mongoose.model("ProfileId", ProfileIdSchema);
