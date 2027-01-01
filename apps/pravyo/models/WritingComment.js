import mongoose from "mongoose";

/**
 * A reader's comment under a piece of writing (owner, 2027-01-01). A ready
 * sentence is SHOWN at once; a student's own words WAIT for the writer.
 * REFUSED: the writer said no, and the sender is not told. REPORTED: hidden
 * at once, until the school (or Praavyo, for writing without a school) looks.
 * Not to be confused with SchoolMagazineArticle.comments, between the writer
 * and the school.
 */
const WritingCommentSchema = new mongoose.Schema(
  {
    writing: { type: mongoose.Schema.Types.ObjectId, ref: "SchoolMagazineArticle", required: true, index: true },
    // The school of the writing: it checks what is reported. null: Praavyo.
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null, index: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    ready: { type: Boolean, default: false },
    status: { type: String, enum: ["SHOWN", "WAITING", "REFUSED", "REPORTED", "REMOVED"], default: "WAITING" },
    // Who reported it is never given to anyone.
    reports: { type: [new mongoose.Schema({ by: String, reason: String, at: Date, was: String }, { _id: false })], default: [], select: false },
    // Looked at and kept: another report does not hide it again.
    keptAt: { type: Date, default: null },
  },
  { timestamps: true }
);
WritingCommentSchema.index({ status: 1, school: 1, updatedAt: -1 });

export default mongoose.models.WritingComment || mongoose.model("WritingComment", WritingCommentSchema);
