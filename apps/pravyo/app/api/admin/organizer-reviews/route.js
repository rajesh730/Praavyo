import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { decideReview, listPendingReviews } from "@/lib/talent/organizerReviews";
import { invalidateWorkIndicatorsCache } from "@/lib/notifications/workIndicators";

export const dynamic = "force-dynamic";

/** GET: every organisation offer waiting for the Super Admin. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load what needs approval" }, async () =>
  successResponse(200, "Offers loaded", { reviews: await listPendingReviews() })
);

/** POST `{ kind, id, decision: "APPROVE" | "REJECT", reason }`. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to save the decision" }, async ({ request, session }) => {
  const body = await request.json().catch(() => ({}));
  const decision = String(body.decision || "").toUpperCase();
  const row = await decideReview({ kind: String(body.kind || "").toUpperCase(), id: String(body.id || ""), decision, reason: body.reason, session, request });
  invalidateWorkIndicatorsCache(session.user.id);
  return successResponse(200, decision === "APPROVE" ? "Approved" : "Rejected", { id: String(row._id), status: row.status });
});
