import { actInChat, openChat } from "@/lib/chat/chat";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** One chat with its latest messages; `?take=` for more of them. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "This chat could not load" }, async ({ request, session, params }) =>
  successResponse(200, "Loaded", await openChat(session, params.id, { take: new URL(request.url).searchParams.get("take") })));

/** Send, report, take back, and what the owner of a group can do. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "That did not work. Please try again." }, async ({ request, session, params }) => {
  await actInChat(session, params.id, await request.json().catch(() => null));
  return successResponse(200, "Saved", {});
});
