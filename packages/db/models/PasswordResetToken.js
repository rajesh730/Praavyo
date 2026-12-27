import mongoose from "mongoose";

/**
 * One "Forgot password" email: a new password, and a link to choose another.
 * Only hashes of both are stored, so a database leak cannot be turned into
 * resets. They work for a day, the link once, and asking again retires the
 * old ones. MongoDB removes expired tokens on its own (TTL index): they are
 * short-lived keys, not records anyone keeps.
 */
const PasswordResetTokenSchema = new mongoose.Schema(
  {
    accountType: { type: String, enum: ["STUDENT", "TEACHER", "SCHOOL", "ORGANIZER"], required: true },
    account: { type: mongoose.Schema.Types.ObjectId, required: true },
    tokenHash: { type: String, required: true, unique: true },
    // The emailed password (bcrypt). Empty once it became the account's password.
    passwordHash: { type: String, default: "" },
    // The account's authVersion when it was sent: a later change of password ends it.
    authVersion: { type: Number, default: 0 },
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
