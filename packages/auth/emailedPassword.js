import crypto from "crypto";
import bcrypt from "bcryptjs";
import { STUDENT_SIGN_IN_STATUSES } from "@pravyo/db/studentStatus";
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
  return startUsing(row, accountType, account);
}

/** Makes the emailed password the account's password. */
async function startUsing(row, accountType, account) {
  const authVersion = await saveNewPassword(accountType, account._id, row.passwordHash);
  if (authVersion === null) return false;
  // The email's two buttons go on working.
  await PasswordResetToken.updateOne({ _id: row._id }, { $set: { passwordHash: "", authVersion } });
  account.authVersion = authVersion;
  if (accountType === "ORGANIZER") account.mustChangePassword = false;
  return true;
}

// Whom each kind of email may sign in: never a Super Admin, never someone blocked.
const MAY_ENTER = {
  STUDENT: { status: { $in: STUDENT_SIGN_IN_STATUSES } },
  TEACHER: {},
  SCHOOL: { role: "SCHOOL_ADMIN" },
  ORGANIZER: { role: "ORGANIZER" },
};

/**
 * The email's "Sign in" button does what typing its password does: the first
 * press makes that the account's password. It works again until the email runs
 * out or the password is changed. Returns { accountType, account } or null.
 */
export async function openEmailedLink(token) {
  if (!/^[a-f0-9]{64}$/.test(String(token || ""))) return null;
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const row = await PasswordResetToken.findOne({ tokenHash, usedAt: null, expiresAt: { $gt: new Date() } }).lean();
  const { accountType } = row || {};
  if (!ACCOUNTS[accountType]) return null;
  const account = await ACCOUNTS[accountType].findOne({ _id: row.account, isDeleted: { $ne: true }, ...MAY_ENTER[accountType] });
  if (!account || (row.authVersion || 0) !== (account.authVersion || 0)) return null;
  if (row.passwordHash && !(await startUsing(row, accountType, account))) return null;
  return { accountType, account };
}
