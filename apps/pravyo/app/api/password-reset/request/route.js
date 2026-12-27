import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { RESET_HOURS, findRecoveryAccount, issueNewPassword, signInHrefOf } from "@/lib/auth/passwordRecovery";
import { sendNewPasswordEmail } from "@/lib/infrastructure/emailService";
import { printableOrigin, CANONICAL_SITE_URL } from "@/lib/public/siteUrl";

export const dynamic = "force-dynamic";

// The same answer whether or not an account matched, so this page cannot be
// used to find out who is on Praavyo.
const GENERIC = "If this account has an email address, a new password is on its way. Check your inbox and spam folder. Use the newest email.";

/**
 * POST — { scope, identifier } — email a new password.
 * Students give their IEMIS number, Praavyo ID or email; teachers their email
 * or username; schools and organisers their email.
 */
export const POST = defineRoute({ roles: null, errorMessage: "Could not send the new password" }, async ({ request }) => {
  const body = (await request.json().catch(() => null)) || {};
  const scope = String(body.scope || "").toLowerCase();
  const identifier = String(body.identifier || "").trim().slice(0, 120);
  if (!["student", "teacher", "school", "organizer"].includes(scope) || !identifier) {
    throw new APIError(scope === "student" ? "Enter your IEMIS number, Praavyo ID or email" : "Enter your email", 400, "VALIDATION_ERROR");
  }

  const ip = String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const checks = await Promise.all([
    applyRateLimit({ key: `reset:ip:${ip}`, windowMs: 15 * 60 * 1000, max: 20 }),
    applyRateLimit({ key: `reset:id:${scope}:${identifier.toLowerCase()}`, windowMs: 60 * 60 * 1000, max: 3 }),
  ]);
  if (checks.some((check) => !check.ok)) {
    throw new APIError("Too many requests. Try again later.", 429, "RATE_LIMITED");
  }

  const account = await findRecoveryAccount(scope, identifier);
  if (account) {
    const { password, token } = await issueNewPassword(account);
    const origin = printableOrigin(process.env.NEXTAUTH_URL || CANONICAL_SITE_URL);
    const sent = await sendNewPasswordEmail({
      to: account.email,
      name: account.name,
      password,
      signInLink: `${origin}${signInHrefOf(account.accountType)}`,
      changeLink: `${origin}/reset-password/${token}`,
      hours: RESET_HOURS,
    });
    if (!sent?.success) console.error("[password-reset] email failed:", sent?.error);
  }
  return successResponse(200, GENERIC, {});
});
