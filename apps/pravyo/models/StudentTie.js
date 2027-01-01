import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

/** Two students without a school: who follows whom. Both follow = they may write to each other. */
const StudentTieSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    people: { type: [{ type: ObjectId, ref: "Student" }], required: true, index: true },
    follows: { type: [ObjectId], default: [] },
    // Said "Not now" or stopped following: the other one cannot ask again.
    saidNo: { type: [ObjectId], default: [] },
    askedBy: { type: ObjectId, default: null },
    askedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

StudentTieSchema.index({ askedBy: 1, askedAt: -1 });

export default mongoose.models.StudentTie || mongoose.model("StudentTie", StudentTieSchema);
