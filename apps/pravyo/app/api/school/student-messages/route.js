import { decideChat, schoolChats } from "@/lib/chat/schoolChat";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** Messages that students reported to their own school, and the school's switch. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Reported messages could not load" }, async ({ session }) =>
  successResponse(200, "Loaded", await schoolChats(session.user.id)));

export const POST = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "That did not work. Please try again." }, async ({ request, session }) => {
  await decideChat(session.user.id, (await request.json().catch(() => null)) || {});
  return successResponse(200, "Saved", {});
});
