import bcrypt from "bcryptjs";
import User from "@pravyo/db/models/User";
import Teacher from "@pravyo/db/models/Teacher";
import Student from "@pravyo/db/models/Student";
import PasswordResetToken from "@pravyo/db/models/PasswordResetToken";

const ACCOUNTS = { STUDENT: Student, TEACHER: Teacher, SCHOOL: User, ORGANIZER: User };

/**
 * Saves an account's new password (already hashed) and signs out its other
 * devices. Returns the account's new authVersion, or null when it is gone.
 */
export async function saveNewPassword(accountType, id, hashed) {
  const account = await ACCOUNTS[accountType].findOneAndUpdate(
    { _id: id, isDeleted: { $ne: true } },
    { $set: { password: hashed, ...(accountType === "ORGANIZER" && { mustChangePassword: false }) }, $inc: { authVersion: 1 } },
    { new: true }
  ).select("email authVersion").lean();
  if (!account) return null;
  // Older teachers also have a shadow User login; keep it from accepting the old password.
  if (accountType === "TEACHER" && account.email) {
    await User.updateOne({ email: account.email, role: "TEACHER" }, { $set: { password: hashed } });
  }
  return account.authVersion || 0;
}

/** Which password the account is on now: every change of password raises it. */
export async function authVersionOf(accountType, id) {
  const account = await ACCOUNTS[accountType].findById(id).select("authVersion").lean();
  return account?.authVersion || 0;
}

/**
 * "Forgot password" emails a new password. Until it is used the old one goes on
 * working, so nobody can lock another person out by asking for it. The first
 * sign-in with it makes it the account's password: true, and `account` is up to date.
 * It is worth nothing once the password was changed some other way.
 */
export async function acceptEmailedPassword(accountType, account, typed) {
  const password = String(typed || "").trim(); // Copied from an email, a space often comes along.
  if (!password || !ACCOUNTS[accountType]) return false;
  const row = await PasswordResetToken.findOne({ accountType, account: account._id, usedAt: null, passwordHash: { $ne: "" }, expiresAt: { $gt: new Date() } })
    .sort({ createdAt: -1 }).select("passwordHash authVersion").lean();
  if (!row?.passwordHash || (row.authVersion || 0) !== (account.authVersion || 0) || !(await bcrypt.compare(password, row.passwordHash))) return false;
  const authVersion = await saveNewPassword(accountType, account._id, row.passwordHash);
  if (authVersion === null) return false;
  // The email's "Choose my own password" button goes on working.
  await PasswordResetToken.updateOne({ _id: row._id }, { $set: { passwordHash: "" } });
  account.authVersion = authVersion;
  if (accountType === "ORGANIZER") account.mustChangePassword = false;
  return true;
}
