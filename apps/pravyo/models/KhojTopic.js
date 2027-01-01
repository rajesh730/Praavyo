import mongoose from "mongoose";

/**
 * A research topic in Praavyo Khoj (owner, 2027-01-01). Students add to it
 * with ordinary writing (SchoolMagazineArticle.topic), so the school reads and
 * publishes research exactly as any other piece.
 *
 * SCHOOL: for that school's students. PRAAVYO and ORGANIZER: for everyone; an
 * organisation's topic waits (PENDING) until Praavyo has read it. STUDENT:
 * started by a piece of writing, and seen only by who can read that piece.
 */
const KhojTopicSchema = new mongoose.Schema(
  {
    giver: { type: String, enum: ["SCHOOL", "PRAAVYO", "ORGANIZER", "STUDENT"], required: true, index: true },
    // The account that gave it: a school or its teacher, an organisation, Praavyo or a student.
    givenBy: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    giverName: { type: String, default: "", trim: true, maxlength: 180 },
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    question: { type: String, default: "", trim: true, maxlength: 300 },
    about: { type: String, default: "", trim: true, maxlength: 5000 },
    findOut: { type: [{ type: String, trim: true, maxlength: 200 }], default: [] },
    links: { type: [new mongoose.Schema({ name: { type: String, trim: true, maxlength: 120 }, url: { type: String, trim: true, maxlength: 600 } }, { _id: false })], default: [] },
    cover: {
      asset: { type: mongoose.Schema.Types.ObjectId, ref: "MediaAsset", default: null },
      url: { type: String, default: "" },
      credit: { type: String, default: "", trim: true, maxlength: 160 },
    },
    // Empty: every grade.
    grades: { type: [String], default: [] },
    // "2027-01-15", the last day to add research. Empty: no last day.
    lastDay: { type: String, default: "" },
    status: { type: String, enum: ["PENDING", "RETURNED", "OPEN", "CLOSED"], default: "OPEN", index: true },
    returnReason: { type: String, default: "", trim: true, maxlength: 500 },
    firstWriting: { type: mongoose.Schema.Types.ObjectId, ref: "SchoolMagazineArticle", default: null, index: true },
    isDeleted: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

KhojTopicSchema.index({ giver: 1, school: 1, isDeleted: 1, createdAt: -1 });

export default mongoose.models.KhojTopic || mongoose.model("KhojTopic", KhojTopicSchema);
