import mongoose from "mongoose";

const schema = new mongoose.Schema({
  school: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  notes: { type: String, default: "", trim: true, maxlength: 3000 },
  status: { type: String, enum: ["OPEN", "IN_PROGRESS", "RESOLVED"], default: "OPEN" },
  owner: { type: String, default: "", trim: true, maxlength: 100 },
  followUp: { type: String, default: "" },
  revision: { type: Number, default: 0 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });
export default mongoose.models.SchoolSupportCase || mongoose.model("SchoolSupportCase", schema);
