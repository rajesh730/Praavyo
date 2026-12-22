import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { RESET_LINK_MINUTES, findRecoveryAccount, issueResetToken } from "@/lib/auth/passwordRecovery";
import { sendPasswordResetEmail } from "@/lib/infrastructure/emailService";
import { printableOrigin, CANONICAL_SITE_URL } from "@/lib/public/siteUrl";

export const dynamic = "force-dynamic";

// The same answer whether or not an account matched, so this page cannot be
// used to find out who is on Praavyo.
const GENERIC = "If an account matches and has a recovery email, a reset link is on its way. Check your inbox and spam folder.";

/**
 * POST — { scope: "student" | "teacher", identifier } — email a reset link.
 * Students give their IEMIS number; teachers their email or username.
 */
export const POST = defineRoute({ roles: null, errorMessage: "Could not send the reset link" }, async ({ request }) => {
  const body = (await request.json().catch(() => null)) || {};
  const scope = String(body.scope || "").toLowerCase();
  const identifier = String(body.identifier || "").trim().slice(0, 120);
  if (!["student", "teacher"].includes(scope) || !identifier) {
    throw new APIError(scope === "student" ? "Enter your IEMIS number" : "Enter your email or username", 400, "VALIDATION_ERROR");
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
    const token = await issueResetToken(account);
    const origin = printableOrigin(process.env.NEXTAUTH_URL || CANONICAL_SITE_URL);
    const sent = await sendPasswordResetEmail({
      to: account.email,
      name: account.name,
      link: `${origin}/reset-password/${token}`,
      minutes: RESET_LINK_MINUTES,
    });
    if (!sent?.success) console.error("[password-reset] email failed:", sent?.error);
  }
  return successResponse(200, GENERIC, {});
});
