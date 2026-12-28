import mongoose from "mongoose";

/** The switch of a camp. `startedAt`: the first time, when every student was told. */
const KhojCampSchema = new mongoose.Schema(
  { _id: { type: String, required: true }, on: { type: Boolean, default: false }, startedAt: { type: Date, default: null } },
  { timestamps: true }
);

export default mongoose.models.KhojCamp || mongoose.model("KhojCamp", KhojCampSchema);
