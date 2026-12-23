import crypto from "crypto";
import bcrypt from "bcryptjs";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import PasswordResetToken from "@pravyo/db/models/PasswordResetToken";
import { findSignInStudentsByIemis, findStudentByMergedPraavyoId } from "@pravyo/db/iemis";
import { STUDENT_SIGN_IN_STATUSES } from "@pravyo/db/studentStatus";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/passwordGenerator";

/**
 * "Forgot password" for students and teachers.
 *
 * A student who left the school (lifelong mode) has no school office to reset
 * their password any more, so they recover it themselves:
 *   - students, through the recovery email they confirmed in Settings;
 *   - teachers, through the email on their account (My Profile).
 * The emailed link carries a random secret; only its hash is stored
 * (PasswordResetToken). It works once, for RESET_LINK_MINUTES.
 */

export const RESET_LINK_MINUTES = 30;
export const RECOVERY_CODE_MINUTES = 15;
export const RECOVERY_CODE_ATTEMPTS = 5;
export const MIN_PASSWORD_LENGTH = 8;

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmail = (value) => EMAIL_PATTERN.test(String(value || "").trim());
export const isWellFormedResetToken = (token) => TOKEN_PATTERN.test(String(token || ""));

export function hashSecret(value) {
  return crypto.createHash("sha256").update(String(value || "")).digest("hex");
}

/** A six-digit code for confirming a recovery email, and its hash. */
export function createRecoveryCode() {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  return { code, codeHash: hashSecret(code) };
}

/** Show "s•••@gmail.com" instead of the full address. */
export function maskEmail(email) {
  const [name = "", domain = ""] = String(email || "").split("@");
  if (!domain) return "";
  return `${name.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(name.length - 1, 6)))}@${domain}`;
}

/**
 * The account a reset request is aimed at, with the email to send to, or null.
 * `scope` is "student" (IEMIS number, Praavyo ID or email) or "teacher" (email
 * or username).
 * Students without a CONFIRMED recovery email get nothing: an unconfirmed
 * address could be anyone's.
 */
export async function findRecoveryAccount(scope, identifier) {
  const value = String(identifier || "").trim();
  if (!value) return null;

  if (scope === "student") {
    let matches = await findSignInStudentsByIemis(value, { limit: 5 });
    if (!matches.length) {
      // Both are unique across Praavyo, so this is one student or none.
      matches = await Student.find({
        $or: [{ platformStudentId: value.toUpperCase() }, { email: value.toLowerCase() }],
        isDeleted: { $ne: true },
        status: { $in: STUDENT_SIGN_IN_STATUSES },
      })
        .select("name status recoveryEmail recoveryEmailVerifiedAt")
        .limit(2)
        .lean();
      if (matches.length > 1) return null;
      if (!matches.length) matches = [await findStudentByMergedPraavyoId(value)].filter(Boolean);
    }
    const active = matches.filter((row) => row.status === "ACTIVE");
    // Two ACTIVE records on one IEMIS number is a data problem for the school
    // to fix; never guess which one to reset.
    if (active.length > 1) return null;
    const student = active[0] || matches[0];
    if (!student?.recoveryEmail || !student.recoveryEmailVerifiedAt) return null;
    return { accountType: "STUDENT", id: student._id, email: student.recoveryEmail, name: student.name };
  }

  if (scope === "teacher") {
    const normalized = value.toLowerCase();
    const teacher = await Teacher.findOne({
      $or: [{ email: normalized }, { username: normalized }],
      isDeleted: { $ne: true },
    }).select("_id name email").lean();
    if (!teacher?.email || !isValidEmail(teacher.email)) return null;
    return { accountType: "TEACHER", id: teacher._id, email: teacher.email, name: teacher.name };
  }

  return null;
}

/** Retire the account's open links and make a new one. Returns the secret. */
export async function issueResetToken(account) {
  const now = new Date();
  await PasswordResetToken.updateMany(
    { accountType: account.accountType, account: account.id, usedAt: null },
    { $set: { usedAt: now } }
  );
  const token = crypto.randomBytes(32).toString("hex");
  await PasswordResetToken.create({
    accountType: account.accountType,
    account: account.id,
    tokenHash: hashSecret(token),
    expiresAt: new Date(now.getTime() + RESET_LINK_MINUTES * 60 * 1000),
  });
  return token;
}

/** The open, unexpired token behind a link, or null. */
export async function findUsableResetToken(token) {
  if (!isWellFormedResetToken(token)) return null;
  const row = await PasswordResetToken.findOne({ tokenHash: hashSecret(token) });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

/** A message when the new password is not acceptable, else "". */
export function newPasswordProblem(password, accountType) {
  const value = String(password || "");
  if (value.length < MIN_PASSWORD_LENGTH) return `Your new password must have at least ${MIN_PASSWORD_LENGTH} characters`;
  if (value.length > 200) return "Choose a shorter password";
  if (accountType === "STUDENT" && value === DEFAULT_STUDENT_PASSWORD) return "Choose a password other than the starting password";
  return "";
}

/**
 * Use a link: set the new password and retire the link (and any other open
 * link for the account). Returns { ok } or { error, status }.
 */
export async function resetPasswordWithToken(token, password) {
  const row = await findUsableResetToken(token);
  if (!row) return { error: "This link has expired or was already used. Ask for a new one.", status: 410 };

  const problem = newPasswordProblem(password, row.accountType);
  if (problem) return { error: problem, status: 400 };

  // Claim the link first, so two submissions cannot both succeed.
  const claimed = await PasswordResetToken.updateOne({ _id: row._id, usedAt: null }, { $set: { usedAt: new Date() } });
  if (!claimed.modifiedCount) return { error: "This link has expired or was already used. Ask for a new one.", status: 410 };

  const hashed = await bcrypt.hash(String(password), 10);
  if (row.accountType === "STUDENT") {
    const result = await Student.updateOne({ _id: row.account, isDeleted: { $ne: true } }, { $set: { password: hashed }, $inc: { authVersion: 1 } });
    if (!result.matchedCount) return { error: "This account is no longer available.", status: 404 };
  } else {
    const teacher = await Teacher.findOneAndUpdate(
      { _id: row.account, isDeleted: { $ne: true } },
      { $set: { password: hashed }, $inc: { authVersion: 1 } },
      { new: true }
    ).select("email").lean();
    if (!teacher) return { error: "This account is no longer available.", status: 404 };
    // Older teachers also have a shadow User login; keep it from accepting
    // the old password (as /api/teacher/password does).
    if (teacher.email) await User.updateOne({ email: teacher.email, role: "TEACHER" }, { $set: { password: hashed } });
  }

  await PasswordResetToken.updateMany(
    { accountType: row.accountType, account: row.account, usedAt: null },
    { $set: { usedAt: new Date() } }
  );
  return { ok: true, accountType: row.accountType };
}
