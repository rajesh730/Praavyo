import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

/** One text message between classmates, or a piece of writing shown to them. Never a picture, file or call. Gone after a year. */
const ChatMessageSchema = new mongoose.Schema(
  {
    chat: { type: ObjectId, ref: "Chat", required: true },
    school: { type: ObjectId, ref: "User", required: true },
    sender: { type: ObjectId, ref: "Student", required: true },
    text: { type: String, required: true, maxLength: 500 },
    // A piece of student writing. Its title is looked up each time: it may be taken down, or not be open to the reader.
    writing: { type: ObjectId, ref: "SchoolMagazineArticle", default: undefined },
    // REPORTED is hidden from everyone until the school decides.
    status: { type: String, enum: ["SHOWN", "REPORTED", "REMOVED", "TAKEN_BACK"], default: "SHOWN" },
    report: { type: new mongoose.Schema({ by: ObjectId, reason: String, at: Date }, { _id: false }), default: null, select: false },
    // The school said it is fine: it cannot be reported again.
    keptAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ChatMessageSchema.index({ chat: 1, createdAt: -1 });
ChatMessageSchema.index({ sender: 1, createdAt: -1 });
ChatMessageSchema.index({ school: 1, status: 1 });
ChatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

export default mongoose.models.ChatMessage || mongoose.model("ChatMessage", ChatMessageSchema);
