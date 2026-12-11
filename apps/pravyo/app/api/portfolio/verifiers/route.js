import { defineRoute } from "@/lib/routeHandler";
import { successResponse } from "@/lib/apiResponse";
import { resolvePortfolioOwner } from "@/lib/portfolio";
import { verifiersForStudent } from "@/lib/portfolioVerification";

export const dynamic = "force-dynamic";

/**
 * GET — teachers a student may ask to verify a portfolio entry: those working
 * now at any school the student studied at on Praavyo.
 */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load teachers" }, async ({ session }) => {
  const owner = await resolvePortfolioOwner(session);
  return successResponse(200, "Teachers loaded", { teachers: await verifiersForStudent(owner.student) });
});
