import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { decideReported, reportedComments } from "@/lib/writing/social";

export const dynamic = "force-dynamic";

/** Comments that someone reported: a school checks its own, Praavyo those without a school. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN", "SUPER_ADMIN"], errorMessage: "Reported comments could not load" }, async ({ session }) =>
  successResponse(200, "Loaded", { comments: await reportedComments(session) }));

export const POST = defineRoute({ roles: ["SCHOOL_ADMIN", "SUPER_ADMIN"], errorMessage: "That did not work. Please try again." }, async ({ request, session }) => {
  const { id, action } = (await request.json().catch(() => null)) || {};
  await decideReported(session, id, action);
  return successResponse(200, "Saved", {});
});
