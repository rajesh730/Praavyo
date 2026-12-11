import mongoose from "mongoose";

const TeacherRecordShareSchema = new mongoose.Schema(
  {
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", required: true, index: true },
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date, default: null, index: true },
    lastViewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

TeacherRecordShareSchema.index({ teacher: 1, revokedAt: 1, createdAt: -1 });
TeacherRecordShareSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.TeacherRecordShare || mongoose.model("TeacherRecordShare", TeacherRecordShareSchema);
