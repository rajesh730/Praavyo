import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { topicPage } from "@/lib/khoj/topics";

export const dynamic = "force-dynamic";

/** One topic, and the research this student may read. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load the topic" }, async ({ params, session }) => successResponse(200, "Loaded", await topicPage(session, params.id)));
