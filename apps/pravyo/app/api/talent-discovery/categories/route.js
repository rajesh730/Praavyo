import { defineRoute } from "@/lib/routeHandler";
import { successResponse } from "@/lib/apiResponse";
import { TALENT_CATEGORIES } from "@/lib/talentDiscovery";

export const GET = defineRoute({ roles: [], connect: false }, async () => successResponse(200, "Talent categories loaded", { categories: TALENT_CATEGORIES }));

