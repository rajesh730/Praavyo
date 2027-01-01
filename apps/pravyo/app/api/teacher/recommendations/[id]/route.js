import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { answerRecommendation } from "@/lib/portfolio/recommendations";

export const dynamic = "force-dynamic";

/** POST { text } or { decline: true }: the teacher's answer. The student hears it. */
export const POST = defineRoute({ roles: ["TEACHER"], errorMessage: "Could not save your answer" }, async ({ request, session, params }) =>
  successResponse(200, "Saved", { status: await answerRecommendation(session.user.id, params.id, await request.json().catch(() => null)) }));
