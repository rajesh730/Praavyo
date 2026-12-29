import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import {
  RECOVERY_CODE_ATTEMPTS,
  RECOVERY_CODE_MINUTES,
  createRecoveryCode,
  hashSecret,
  isValidEmail,
  maskEmail,
} from "@/lib/auth/passwordRecovery";
import { sendRecoveryCodeEmail } from "@/lib/infrastructure/emailService";

export const dynamic = "force-dynamic";

const view = (student) => ({
  recoveryEmail: student.recoveryEmail || "",
  verified: Boolean(student.recoveryEmail && student.recoveryEmailVerifiedAt),
  pendingEmail: student.recoveryPending?.expiresAt > new Date() ? maskEmail(student.recoveryPending.email) : "",
});

async function ownStudent(session, extra = "") {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
    .select(`name recoveryEmail recoveryEmailVerifiedAt recoveryPending.email recoveryPending.expiresAt recoveryPending.attempts ${extra}`.trim());
  if (!student) throw new APIError("Student account not found", 404, "NOT_FOUND");
  return student;
}

/** GET — the student's recovery email and whether it is confirmed. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load" }, async ({ session }) => {
  return successResponse(200, "Loaded", view(await ownStudent(session)));
});

/**
 * POST — { action: "send", email } emails a six-digit code;
 *        { action: "confirm", code } confirms the address;
 *        { action: "remove" } stops using it for recovery.
 */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to save" }, async ({ request, session }) => {
  const body = (await request.json().catch(() => null)) || {};
  const action = String(body.action || "");

  if (action === "send") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!isValidEmail(email)) throw new APIError("Enter a valid email address", 400, "VALIDATION_ERROR");
    const limit = await applyRateLimit({ key: `recovery-code:${session.user.id}`, windowMs: 60 * 60 * 1000, max: 5 });
    if (!limit.ok) throw new APIError("Too many codes sent. Try again in an hour.", 429, "RATE_LIMITED");

    const student = await ownStudent(session);
    const { code, codeHash } = createRecoveryCode();
    const sent = await sendRecoveryCodeEmail({ to: email, name: student.name, code, minutes: RECOVERY_CODE_MINUTES });
    if (!sent?.success) throw new APIError("The code could not be sent. Check the address and try again later.", 502, "EMAIL_FAILED");
    student.recoveryPending = {
      email,
      codeHash,
      expiresAt: new Date(Date.now() + RECOVERY_CODE_MINUTES * 60 * 1000),
      attempts: 0,
    };
    await student.save();
    return successResponse(200, `We sent a code to ${maskEmail(email)}`, view(student));
  }

  if (action === "confirm") {
    const student = await ownStudent(session, "+recoveryPending.codeHash");
    const pending = student.recoveryPending || {};
    if (!pending.email || !pending.codeHash || !(pending.expiresAt > new Date())) {
      throw new APIError("The code has expired. Send a new one.", 400, "CODE_EXPIRED");
    }
    if ((pending.attempts || 0) >= RECOVERY_CODE_ATTEMPTS) {
      throw new APIError("Too many wrong codes. Send a new one.", 400, "TOO_MANY_ATTEMPTS");
    }
    const code = String(body.code || "").replace(/\D/g, "");
    if (hashSecret(code) !== pending.codeHash) {
      student.recoveryPending.attempts = (pending.attempts || 0) + 1;
      await student.save();
      throw new APIError("That code is not right. Check the email and try again.", 400, "WRONG_CODE");
    }
    student.recoveryEmail = pending.email;
    student.recoveryEmailVerifiedAt = new Date();
    student.recoveryPending = { email: "", codeHash: "", expiresAt: null, attempts: 0 };
    await student.save();
    return successResponse(200, "Recovery email confirmed", view(student));
  }

  if (action === "remove") {
    const student = await ownStudent(session);
    student.recoveryEmail = "";
    student.recoveryEmailVerifiedAt = null;
    student.recoveryPending = { email: "", codeHash: "", expiresAt: null, attempts: 0 };
    await student.save();
    return successResponse(200, "Recovery email removed", view(student));
  }

  throw new APIError("Unknown action", 400, "VALIDATION_ERROR");
});
