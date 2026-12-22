import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { findUsableResetToken, resetPasswordWithToken } from "@/lib/auth/passwordRecovery";

export const dynamic = "force-dynamic";

async function limitByIp(request) {
  const ip = String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const check = await applyRateLimit({ key: `reset-confirm:${ip}`, windowMs: 15 * 60 * 1000, max: 30 });
  if (!check.ok) throw new APIError("Too many attempts. Try again later.", 429, "RATE_LIMITED");
}

/** GET ?token= — whether a reset link can still be used. */
export const GET = defineRoute({ roles: null, errorMessage: "Could not check the link" }, async ({ request }) => {
  await limitByIp(request);
  const token = new URL(request.url).searchParams.get("token");
  const row = await findUsableResetToken(token);
  return successResponse(200, row ? "Link is valid" : "Link expired", {
    valid: Boolean(row),
    accountType: row?.accountType || null,
  });
});

/** POST — { token, password } — set the new password; the link is used up. */
export const POST = defineRoute({ roles: null, errorMessage: "Could not reset the password" }, async ({ request }) => {
  await limitByIp(request);
  const body = (await request.json().catch(() => null)) || {};
  const result = await resetPasswordWithToken(body.token, body.password);
  if (!result.ok) throw new APIError(result.error, result.status, "RESET_FAILED");
  return successResponse(200, "Your password is changed. Sign in with the new one.", {
    signInHref: result.accountType === "STUDENT" ? "/student/login" : "/login?as=teacher",
  });
});
