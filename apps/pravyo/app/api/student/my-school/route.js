import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { schoolToday } from "@/lib/students/mySchool";

export const dynamic = "force-dynamic";

/** What is new and what is waiting at the student's own school. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load My School" }, async ({ session }) => successResponse(200, "Loaded", await schoolToday(session)));
