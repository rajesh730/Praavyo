import mongoose from "mongoose";

/**
 * One kind of fault, counted each time it happens again. Written only by
 * apps/pravyo/lib/faults/faultLog.js, read by Super Admin's Fault Report.
 * `about`: the address of an email that did not leave. MongoDB removes a fault
 * 90 days after it last happened.
 */
const FaultSchema = new mongoose.Schema(
  {
    _id: String,
    kind: { type: String, enum: ["EMAIL", "SCREEN", "SERVER"], required: true },
    where: { type: String, default: "" },
    message: { type: String, default: "" },
    detail: { type: String, default: "" },
    about: { type: String, default: "" },
    count: { type: Number, default: 0 },
    firstAt: { type: Date, required: true },
    lastAt: { type: Date, required: true },
    fixedAt: { type: Date, default: null },
  },
  { versionKey: false }
);
FaultSchema.index({ lastAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.models.Fault || mongoose.model("Fault", FaultSchema);
