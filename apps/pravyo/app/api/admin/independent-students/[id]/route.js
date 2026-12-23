import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { actOnIndependentStudent, independentStudentDetails } from "@/lib/admin/independentStudents";

export const dynamic = "force-dynamic";

/** GET: everything Super Admin may see about one student. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load the student" }, async ({ params }) =>
  successResponse(200, "Loaded", await independentStudentDetails(params.id))
);

/** POST { action: BLOCK (with reason) | UNBLOCK | SEND_PASSWORD_LINK }. */
export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not save the change" }, async ({ request, session, params }) => {
  const body = await request.json().catch(() => null);
  return successResponse(200, await actOnIndependentStudent({ id: params.id, body, session, request }), {});
});
