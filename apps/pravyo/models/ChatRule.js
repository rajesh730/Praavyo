import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

/** What one school decided about its students' messages. No record: messages are on. `_id` is the school. */
const ChatRuleSchema = new mongoose.Schema(
  {
    _id: { type: ObjectId, ref: "User" },
    off: { type: Boolean, default: false },
    paused: { type: [new mongoose.Schema({ student: { type: ObjectId, ref: "Student" }, until: Date }, { _id: false })], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.ChatRule || mongoose.model("ChatRule", ChatRuleSchema);
