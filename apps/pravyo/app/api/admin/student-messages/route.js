import { PRAAVYO_HOUSE } from "@/lib/chat/followRules";
import { decideChat, schoolChats } from "@/lib/chat/schoolChat";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** Praavyo looks after the chats of students without a school, as a school does for its own. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Reported messages could not load" }, async () =>
  successResponse(200, "Loaded", await schoolChats(PRAAVYO_HOUSE)));

export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "That did not work. Please try again." }, async ({ request }) => {
  await decideChat(PRAAVYO_HOUSE, (await request.json().catch(() => null)) || {});
  return successResponse(200, "Saved", {});
});
