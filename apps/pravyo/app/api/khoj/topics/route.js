import { applyRateLimit } from "@/lib/auth/rateLimit";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { createTopic, listTopics } from "@/lib/khoj/topicDesk";

export const dynamic = "force-dynamic";
const roles = ["SCHOOL_ADMIN", "TEACHER", "ORGANIZER", "SUPER_ADMIN"];

/** The research topics this account gives. */
export const GET = defineRoute({ roles, errorMessage: "Could not load the topics" }, async ({ session }) => successResponse(200, "Loaded", await listTopics(session)));

export const POST = defineRoute({ roles, errorMessage: "Could not save the topic" }, async ({ request, session }) => {
  const rate = await applyRateLimit({ key: `khoj-topic:${session.user.id}`, windowMs: 60 * 60 * 1000, max: 20 });
  if (!rate.ok) throw new APIError("That is many topics in one hour. Please wait a little.", 429, "RATE_LIMITED");
  return successResponse(201, await createTopic(session, await request.json().catch(() => null)));
});
