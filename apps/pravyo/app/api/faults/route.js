import { requestIp, describeDevice } from "@pravyo/db/platformTracking";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { cleanPath } from "@/lib/faults/faultText";
import { recordFault } from "@/lib/faults/faultLog";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

/** POST: a screen crashed in someone's browser, signed in or not. It is a claim, so it is only listed. */
export const POST = defineRoute({ errorMessage: "Could not save the report" }, async ({ request }) => {
  const { ok } = await applyRateLimit({ key: `fault:${requestIp(request) || "unknown"}`, windowMs: 60 * 60 * 1000, max: 20 });
  const body = ok ? await request.json().catch(() => null) : null;
  if (body) {
    const digest = /^[\w@;-]{1,40}$/.test(body.digest || "") ? `Server number ${body.digest}` : "";
    const lines = String(body.detail || "").split("\n").filter((line) => /^\s*at |@/.test(line)).slice(0, 5).map((line) => line.trim().replace(/https?:\/\/[^/\s)]+/g, ""));
    await recordFault({ kind: "SCREEN", where: cleanPath(body.path), message: body.message, detail: [describeDevice(request.headers.get("user-agent")), digest, ...lines].filter(Boolean).join("\n") });
  }
  return successResponse(200, "Thank you");
});
