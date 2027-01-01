import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { schoolSupportSummary } from "@/lib/admin/schoolSupport";
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load school activity" }, async () => successResponse(200, "Loaded", await schoolSupportSummary()));
