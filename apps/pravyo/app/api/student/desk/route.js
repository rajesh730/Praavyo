import { deskToday } from "@/lib/desk/desk";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: today's Praavyo Desk post, or null. The same for every student. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load today's post" }, async () =>
  successResponse(200, "Loaded", await deskToday())
);
