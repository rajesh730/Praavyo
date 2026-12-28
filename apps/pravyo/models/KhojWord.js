import mongoose from "mongoose";

/** One old word saved by one student. The _id is camp:student:word, so nobody saves the same word twice. */
const KhojWordSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    camp: { type: String, required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    key: { type: String, required: true },
    word: { type: String, required: true, maxlength: 40 },
    meaning: { type: String, required: true, maxlength: 300 },
    toldBy: { type: String, required: true },
    district: { type: String, required: true },
    removedAt: { type: Date, default: null },
    removedReason: { type: String, default: "" },
    // Students who said something is wrong with it.
    reports: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true }
);
KhojWordSchema.index({ camp: 1, removedAt: 1, createdAt: -1 });
KhojWordSchema.index({ student: 1, createdAt: -1 });
KhojWordSchema.index({ camp: 1, key: 1 });

export default mongoose.models.KhojWord || mongoose.model("KhojWord", KhojWordSchema);
