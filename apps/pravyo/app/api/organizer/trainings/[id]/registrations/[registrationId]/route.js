import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { actOnRegistration } from "@/lib/trainings/trainingDesk";

export const dynamic = "force-dynamic";

// An organisation: its own trainings: act on one school's registration (complete, return, remind, reopen).
export const POST = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to update the registration" }, async ({ request, params, session }) => {
  const body = await request.json().catch(() => ({}));
  const { message, registration } = await actOnRegistration(session, params.id, params.registrationId, body);
  return successResponse(200, message, { registration });
});
