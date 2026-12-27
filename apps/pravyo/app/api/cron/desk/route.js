import { alertStudents } from "@/lib/desk/deskAlert";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/**
 * GET: the daily job of vercel.json (02:00 UTC, about 8 in the morning in
 * Nepal). Open to everyone, because all it can do is send the day's one alert.
 */
export const GET = defineRoute({ errorMessage: "Could not tell the students" }, async () => {
  await alertStudents();
  return successResponse(200, "Done");
});
