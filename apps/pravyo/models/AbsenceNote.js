import mongoose from "mongoose";

/** "I will be absent": the student writes, a parent says yes, the class teacher or the school accepts. */
const person = { type: mongoose.Schema.Types.ObjectId, default: null };
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  grade: { type: String, required: true },
  name: { type: String, required: true },
  // First and last day in Nepal, as "2027-01-03".
  from: { type: String, required: true },
  to: { type: String, required: true },
  reason: { type: String, enum: ["SICK", "FAMILY", "FESTIVAL", "OTHER"], required: true },
  note: { type: String, trim: true, maxlength: 300, default: "" },
  sentBy: { type: String, enum: ["STUDENT", "PARENT"], required: true },
  // Nobody at home could say yes on Praavyo; whoever answers should call.
  noParent: { type: Boolean, default: false },
  // TEACHER: waits for the class teacher or the school.
  status: { type: String, enum: ["PARENT", "TEACHER", "ACCEPTED", "PARENT_NO", "TEACHER_NO", "TAKEN_BACK"], required: true },
  parent: { ...person, ref: "Parent" },
  parentAt: { type: Date, default: null },
  teacher: { ...person, ref: "Teacher" },
  // Empty on notes from before 2027-01-01: the class teacher answered those.
  answeredBy: { type: String, enum: ["", "TEACHER", "SCHOOL"], default: "" },
  teacherAt: { type: Date, default: null },
  answer: { type: String, trim: true, maxlength: 200, default: "" },
}, { timestamps: true });
schema.index({ student: 1, from: -1 });
schema.index({ school: 1, status: 1, from: 1 });
export default mongoose.models.AbsenceNote || mongoose.model("AbsenceNote", schema);
