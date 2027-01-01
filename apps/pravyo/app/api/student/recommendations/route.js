import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { resolvePortfolioOwner } from "@/lib/portfolio/portfolio";
import { verifiersForStudent } from "@/lib/portfolio/portfolioVerification";
import { askForRecommendation, ownRecommendations } from "@/lib/portfolio/recommendations";

export const dynamic = "force-dynamic";

/** The student's recommendations, and the teachers they may ask. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load your recommendations" }, async ({ session }) => {
  const { student } = await resolvePortfolioOwner(session);
  const [recommendations, teachers] = await Promise.all([ownRecommendations(student._id), verifiersForStudent(student)]);
  return successResponse(200, "Loaded", { recommendations, teachers });
});

/** POST { teacherId, schoolId, about }: ask one teacher. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not send your request" }, async ({ request, session }) => {
  const { student } = await resolvePortfolioOwner(session);
  const id = await askForRecommendation(student, await request.json().catch(() => null));
  return successResponse(201, "Your teacher was asked.", { id });
});
