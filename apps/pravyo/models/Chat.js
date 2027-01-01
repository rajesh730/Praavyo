import mongoose from "mongoose";

const { ObjectId, Mixed } = mongoose.Schema.Types;

/**
 * Where students of one class write to each other (text only):
 *   CLASS  everyone of the grade; nobody is listed, the grade decides
 *   GROUP  made by a student, with classmates
 *   PAIR   two classmates
 * Who may open one is decided again at every request (lib/chat/chat.js): only
 * people who are in the same class now.
 */
const ChatSchema = new mongoose.Schema(
  {
    // One chat for one class or pair, also when two people start it together.
    key: { type: String, required: true, unique: true },
    kind: { type: String, enum: ["CLASS", "GROUP", "PAIR"], required: true },
    school: { type: ObjectId, ref: "User", required: true, index: true },
    name: { type: String, default: "", maxLength: 40 },
    owner: { type: ObjectId, ref: "Student", default: null },
    members: { type: [{ type: ObjectId, ref: "Student" }], default: [], index: true },
    // Went out by themselves: nobody can put them back.
    left: { type: [ObjectId], default: [] },
    blockedBy: { type: [ObjectId], default: [] },
    // Student id -> when they last had it open.
    reads: { type: Mixed, default: () => ({}) },
    last: {
      type: new mongoose.Schema({ message: ObjectId, sender: ObjectId, text: String, at: Date }, { _id: false }),
      default: null,
    },
  },
  { timestamps: true, minimize: false }
);

export default mongoose.models.Chat || mongoose.model("Chat", ChatSchema);
