import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { recommendationsToWrite } from "@/lib/portfolio/recommendations";

export const dynamic = "force-dynamic";

/** Students who asked this teacher to write a few lines about them. */
export const GET = defineRoute({ roles: ["TEACHER"], errorMessage: "Could not load the requests" }, async ({ session }) =>
  successResponse(200, "Loaded", { requests: await recommendationsToWrite(session.user.id) }));
