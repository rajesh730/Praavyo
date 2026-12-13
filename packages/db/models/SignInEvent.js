import mongoose from "mongoose";

/**
 * One sign-in attempt, successful or not, for any account type.
 *
 * Written only by packages/auth/authOptions.js (through
 * packages/db/platformTracking.js) and read only by the Super Admin
 * (Activity & Sign-ins). Passwords, card secrets and session tokens are never
 * stored here: `identifier` is what the person typed in the account box.
 */
const SignInEventSchema = new mongoose.Schema(
  {
    success: { type: Boolean, required: true },
    // SCHOOL_ADMIN, TEACHER, STUDENT, PARENT, ORGANIZER, SUPER_ADMIN, or
    // UNKNOWN when a failed attempt matched no account.
    accountType: { type: String, default: "UNKNOWN", trim: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, default: "", trim: true },
    identifier: { type: String, default: "", trim: true },
    // The school the session opened in (a school admin IS its school). Empty
    // for guardians, organisers, the Super Admin, and teachers at several
    // schools until they pick one.
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    schoolName: { type: String, default: "", trim: true },
    method: { type: String, default: "Password", trim: true },
    failureReason: { type: String, default: "", trim: true },
    ip: { type: String, default: "", trim: true },
    device: { type: String, default: "", trim: true },
    userAgent: { type: String, default: "", trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

SignInEventSchema.index({ createdAt: -1 });
SignInEventSchema.index({ accountId: 1, createdAt: -1 });
SignInEventSchema.index({ school: 1, createdAt: -1 });
SignInEventSchema.index({ success: 1, createdAt: -1 });

export default mongoose.models.SignInEvent ||
  mongoose.model("SignInEvent", SignInEventSchema);
