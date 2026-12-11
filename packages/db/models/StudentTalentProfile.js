import mongoose from "mongoose";

const talentCategorySchema = new mongoose.Schema({
  category: { type: String, required: true, trim: true, maxlength: 40 },
  item: { type: String, required: true, trim: true, maxlength: 100 },
}, { _id: false });

const schoolApprovalSchema = new mongoose.Schema({
  status: { type: String, enum: ["NONE", "APPROVED", "DECLINED"], default: "NONE" },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  studentPermissionConfirmed: { type: Boolean, default: false },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  approvedAt: { type: Date, default: null },
  note: { type: String, trim: true, maxlength: 300, default: "" },
}, { _id: false });

const StudentTalentProfileSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, unique: true },
  categories: { type: [talentCategorySchema], default: [] },
  studentOptIn: { type: Boolean, default: false },
  studentOptedAt: { type: Date, default: null },
  schoolApproval: { type: schoolApprovalSchema, default: () => ({}) },
}, { timestamps: true });

StudentTalentProfileSchema.index({ "categories.category": 1, "categories.item": 1, studentOptIn: 1 });
StudentTalentProfileSchema.index({ "schoolApproval.school": 1, "schoolApproval.status": 1 });

export default mongoose.models.StudentTalentProfile || mongoose.model("StudentTalentProfile", StudentTalentProfileSchema);

