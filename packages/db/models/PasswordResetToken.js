import mongoose from "mongoose";

/**
 * One "Forgot password" link. The link carries a random secret; only its
 * SHA-256 hash is stored, so a database leak cannot be turned into resets.
 * A token works once, for 30 minutes, and asking for a new one retires the
 * old ones. MongoDB removes expired tokens on its own (TTL index): they are
 * short-lived keys, not records anyone keeps.
 */
const PasswordResetTokenSchema = new mongoose.Schema(
  {
    accountType: { type: String, enum: ["STUDENT", "TEACHER"], required: true },
    account: { type: mongoose.Schema.Types.ObjectId, required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

PasswordResetTokenSchema.index({ accountType: 1, account: 1, usedAt: 1 });
// Removed a day after expiry, so a used or expired link still reads as
// "expired" (not "unknown") for a while.
PasswordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export default mongoose.models.PasswordResetToken ||
  mongoose.model("PasswordResetToken", PasswordResetTokenSchema);
