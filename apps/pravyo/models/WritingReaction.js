import mongoose from "mongoose";

/**
 * What one signed-in person did with one piece of writing: opened it, liked
 * it, or shared it on their school's Wall. The _id is writing:role:person, so
 * a second tap never counts twice.
 */
const WritingReactionSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    writing: { type: mongoose.Schema.Types.ObjectId, ref: "SchoolMagazineArticle", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", default: null },
    openedAt: { type: Date, default: null },
    likedAt: { type: Date, default: null },
    sharedAt: { type: Date, default: null },
    // On the Wall of this school.
    sharedIn: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);
WritingReactionSchema.index({ writing: 1, likedAt: -1 });
WritingReactionSchema.index({ sharedIn: 1, sharedAt: -1 });
WritingReactionSchema.index({ student: 1 });

export default mongoose.models.WritingReaction || mongoose.model("WritingReaction", WritingReactionSchema);
