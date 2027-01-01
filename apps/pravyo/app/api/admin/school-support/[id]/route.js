import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { createSupportCase, schoolSupportDetail, updateSupportCase } from "@/lib/admin/schoolSupport";
export const GET = defineRoute({ roles: ["SUPER_ADMIN"] }, async ({ params }) => successResponse(200, "Loaded", await schoolSupportDetail(params.id)));
export const POST = defineRoute({ roles: ["SUPER_ADMIN"] }, async ({ params, request, session }) => successResponse(201, "Saved", await createSupportCase(params.id, await request.json().catch(() => null), session.user.id)));
export const PATCH = defineRoute({ roles: ["SUPER_ADMIN"] }, async ({ params, request, session }) => { const body = await request.json().catch(() => null); return successResponse(200, "Saved", await updateSupportCase(params.id, body?.id, body, session.user.id)); });
