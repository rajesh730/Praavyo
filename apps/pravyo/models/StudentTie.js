import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

/** Two students without a school: who follows whom, one row for each two. Rules: lib/chat/followRules.js */
const StudentTieSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    people: { type: [{ type: ObjectId, ref: "Student" }], required: true, index: true },
    follows: { type: [ObjectId], default: [] },
    // Said "Not now", or stopped following: not shown as new again. Never told to the other one.
    answered: { type: [ObjectId], default: [] },
    // Who blocked the other.
    blocked: { type: [ObjectId], default: [] },
    askedBy: { type: ObjectId, default: null },
    askedAt: { type: Date, default: null },
    // Told once that they follow each other, however often one stops and starts again.
    connectedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

StudentTieSchema.index({ askedBy: 1, askedAt: -1 });

export default mongoose.models.StudentTie || mongoose.model("StudentTie", StudentTieSchema);
