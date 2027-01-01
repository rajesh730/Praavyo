import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { researchHome } from "@/lib/khoj/topics";

export const dynamic = "force-dynamic";

/** The research topics this student can see, in three groups. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load the topics" }, async ({ session }) => successResponse(200, "Loaded", await researchHome(session)));
