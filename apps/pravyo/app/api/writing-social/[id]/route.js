import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { actOn, socialOf } from "@/lib/writing/social";

export const dynamic = "force-dynamic";

/** Likes, comments and sharing under one piece of writing, for a signed-in student or teacher. */
export const GET = defineRoute({ roles: ["STUDENT", "TEACHER"], errorMessage: "Likes and comments could not load" }, async ({ session, params }) =>
  successResponse(200, "Loaded", await socialOf(session, params.id)));

export const POST = defineRoute({ roles: ["STUDENT", "TEACHER"], errorMessage: "That did not work. Please try again." }, async ({ request, session, params }) => {
  await actOn(session, params.id, await request.json().catch(() => null));
  return successResponse(200, "Saved", {});
});
