import { chatList, startChat } from "@/lib/chat/chat";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** A student's chats with classmates. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Messages could not load" }, async ({ session }) =>
  successResponse(200, "Loaded", await chatList(session)));

/** `{ person }` opens the chat with one classmate; `{ name, people }` makes a group. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "That did not work. Please try again." }, async ({ request, session }) =>
  successResponse(200, "Ready", { id: await startChat(session, await request.json().catch(() => null)) }));
