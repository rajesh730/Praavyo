import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { deleteIndependentWriting, markWritingRead } from "@/lib/writing/independentWriting";

export const dynamic = "force-dynamic";

/** POST { postedAt }: Super Admin has read this version. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request, params }) => {
  const body = await request.json().catch(() => null);
  await markWritingRead(params.id, body?.postedAt);
  return successResponse(200, "Read", {});
});

/** DELETE { reason? }: the student is told, with the reason if there is one. */
export const DELETE = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not delete the writing" }, async ({ request, session, params }) => {
  const body = await request.json().catch(() => null);
  return successResponse(200, await deleteIndependentWriting({ id: params.id, reason: body?.reason, session, request }), {});
});
