import { alertDeskReaders } from "@/lib/desk/deskAlert";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/**
 * GET: the daily jobs of vercel.json, soon after each hour of DESK_TIMES. The
 * free plan starts a job at any minute of its hour, so each has a second one an
 * hour later. Open to everyone, because it can only tell what nobody was told yet.
 */
export const GET = defineRoute({ errorMessage: "Could not send the alert" }, async () => {
  await alertDeskReaders();
  return successResponse(200, "Done");
});
