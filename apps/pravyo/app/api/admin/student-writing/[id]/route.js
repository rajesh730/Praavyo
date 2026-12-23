import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { deleteIndependentWriting } from "@/lib/writing/independentWriting";

export const dynamic = "force-dynamic";

/** DELETE { reason? }: the student is told, with the reason if there is one. */
export const DELETE = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not delete the writing" }, async ({ request, session, params }) => {
  const body = await request.json().catch(() => null);
  return successResponse(200, await deleteIndependentWriting({ id: params.id, reason: body?.reason, session, request }), {});
});
