import mongoose from "mongoose";

/** What Khoj keeps about one student (_id) besides the words: removed posts, a pause, and certificates. */
const KhojMemberSchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, required: true },
    removals: { type: Number, default: 0 },
    lastRemovedAt: { type: Date, default: null },
    pausedUntil: { type: Date, default: null },
    certificates: {
      type: [new mongoose.Schema({ words: Number, code: String, name: String, issuedAt: Date }, { _id: false })],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.models.KhojMember || mongoose.model("KhojMember", KhojMemberSchema);
