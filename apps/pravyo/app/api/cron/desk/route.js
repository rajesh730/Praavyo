import { alertDeskReaders } from "@/lib/desk/deskAlert";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/**
 * GET: the daily job of vercel.json (02:00 UTC, about 8 in the morning in
 * Nepal). Open to everyone, because it can only tell what nobody was told yet.
 */
export const GET = defineRoute({ errorMessage: "Could not send the alert" }, async () => {
  await alertDeskReaders();
  return successResponse(200, "Done");
});
