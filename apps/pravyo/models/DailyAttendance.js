import mongoose from "mongoose";

const entry = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
  name: { type: String, required: true },
  rollNumber: { type: String, default: "" },
  section: { type: String, default: "" },
  status: { type: String, enum: ["PRESENT", "ABSENT", "LEAVE"], required: true },
}, { _id: false });

const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  school: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  grade: { type: String, required: true },
  day: { type: String, required: true },
  entries: { type: [entry], required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Teacher", required: true },
  revision: { type: Number, default: 0 },
}, { timestamps: true });
schema.index({ school: 1, grade: 1, day: 1 }, { unique: true });
schema.index({ "entries.student": 1, day: 1 });
export default mongoose.models.DailyAttendance || mongoose.model("DailyAttendance", schema);
