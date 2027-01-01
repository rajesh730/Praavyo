import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { resolvePortfolioOwner } from "@/lib/portfolio/portfolio";
import { decideRecommendation } from "@/lib/portfolio/recommendations";

export const dynamic = "force-dynamic";

/** PATCH { choice: "SHOW" | "HIDE" | "REMOVE" }: the student decides. */
export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not save your choice" }, async ({ request, session, params }) => {
  const { student } = await resolvePortfolioOwner(session);
  const body = await request.json().catch(() => null);
  return successResponse(200, "Saved", { status: await decideRecommendation(student._id, params.id, body?.choice) });
});
