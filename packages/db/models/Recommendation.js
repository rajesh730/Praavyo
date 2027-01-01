import mongoose from "mongoose";

/**
 * A few lines a teacher writes about a student, because the student asked.
 *
 *   ASKED     waiting for the teacher
 *   DECLINED  the teacher said no
 *   WRITTEN   only the student sees it, until they decide
 *   SHOWN     on the student's profile
 *   HIDDEN    kept by the student, not on the profile
 *   REMOVED   taken away or cancelled by the student
 *
 * The student never edits the words, and nobody writes without being asked.
 */
export const RECOMMENDATION_STATUSES = ["ASKED", "DECLINED", "WRITTEN", "SHOWN", "HIDDEN", "REMOVED"];

const RecommendationSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", required: true },
    // The school where the teacher taught the student.
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // What the student would like them to write about.
    about: { type: String, trim: true, maxlength: 300, default: "" },
    text: { type: String, trim: true, maxlength: 1000, default: "" },
    status: { type: String, enum: RECOMMENDATION_STATUSES, default: "ASKED" },
    // As they were when it was written: it stays true after the teacher leaves.
    teacherName: { type: String, trim: true, maxlength: 120, default: "" },
    teacherRole: { type: String, trim: true, maxlength: 120, default: "" },
    schoolName: { type: String, trim: true, maxlength: 200, default: "" },
    writtenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

RecommendationSchema.index({ student: 1, status: 1 });
RecommendationSchema.index({ teacher: 1, status: 1 });

export default mongoose.models.Recommendation || mongoose.model("Recommendation", RecommendationSchema);
