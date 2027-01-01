import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { changeTopic, deleteTopic, topicResearch } from "@/lib/khoj/topicDesk";

export const dynamic = "force-dynamic";
const roles = ["SCHOOL_ADMIN", "TEACHER", "ORGANIZER", "SUPER_ADMIN"];

/** What students added to one topic. */
export const GET = defineRoute({ roles, errorMessage: "Could not load the research" }, async ({ params, session }) => successResponse(200, "Loaded", { research: await topicResearch(session, params.id) }));

export const PATCH = defineRoute({ roles, errorMessage: "Could not change the topic" }, async ({ request, params, session }) =>
  successResponse(200, await changeTopic(session, params.id, await request.json().catch(() => null))));

export const DELETE = defineRoute({ roles, errorMessage: "Could not delete the topic" }, async ({ params, session }) => {
  await deleteTopic(session, params.id);
  return successResponse(200, "Deleted. Everything students wrote stays theirs.");
});
