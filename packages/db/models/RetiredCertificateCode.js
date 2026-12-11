import mongoose from "mongoose";

/**
 * A certificate code that no longer stands for a valid certificate, so that
 * /verify can say WHY instead of "not found":
 *
 *   REVOKED   withdrawn (issued in error, result removed, training undone)
 *   REPLACED  a corrected certificate was issued under a new code; the old
 *             printout must not be trusted any more
 *
 * Kept in its own collection because event results are rewritten as a whole
 * on republish (delete and insert): anything stored on the Achievement itself
 * would be lost. A snapshot of what the certificate said is kept with it.
 */
const RetiredCertificateCodeSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, uppercase: true },
    kind: { type: String, enum: ["REVOKED", "REPLACED"], required: true },
    achievement: { type: mongoose.Schema.Types.ObjectId, ref: "Achievement", default: null },
    recipientName: { type: String, trim: true, default: "" },
    title: { type: String, trim: true, default: "" },
    reason: { type: String, trim: true, maxlength: 300, default: "" },
    issuedAt: { type: Date, default: null },
    retiredAt: { type: Date, default: Date.now },
    retiredBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    retiredByRole: { type: String, default: "" },
  },
  { timestamps: true }
);

RetiredCertificateCodeSchema.index({ code: 1 }, { unique: true });
RetiredCertificateCodeSchema.index({ achievement: 1 });

export default mongoose.models.RetiredCertificateCode ||
  mongoose.model("RetiredCertificateCode", RetiredCertificateCodeSchema);
