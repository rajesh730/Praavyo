import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { loadSchoolScores } from "@/lib/schools/schoolScoreFacts";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";

export const dynamic = "force-dynamic";

/** GET: the school's own points and what brings more. Never another school's. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Could not load your points" }, async ({ session }) => {
  const id = String(session.user.id);
  const [scores, isPublic] = await Promise.all([loadSchoolScores([id]), SchoolShowcaseProfile.exists({ school: id, visibility: "PUBLIC" })]);
  const { points, parts, steps } = scores.get(id);
  return successResponse(200, "Loaded", { points, parts, steps, isPublic: Boolean(isPublic) });
});
