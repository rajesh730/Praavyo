import { changeFollow, myConnections, studentsToFollow } from "@/lib/chat/follows";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** Students to follow, as a list. Empty for everyone with a school. `?mine`: followers, following and who waits for an answer. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "The list did not open" }, async ({ request, session }) =>
  successResponse(200, "Loaded", new URL(request.url).searchParams.has("mine") ? await myConnections(session) : await studentsToFollow(session)));

/** `{ person, action }`: see changeFollow, for students without a school. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "That did not work. Please try again." }, async ({ request, session }) =>
  successResponse(200, "Saved", { state: await changeFollow(session, (await request.json().catch(() => null)) || {}) }));
