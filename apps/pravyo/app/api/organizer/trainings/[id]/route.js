import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { deleteManagedTraining, getManagedTraining, updateManagedTraining } from "@/lib/trainings/trainingDesk";

export const dynamic = "force-dynamic";

// An organisation: its own trainings. Rules live in lib/trainings/trainingDesk.js.
export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to load the training" }, async ({ params, session }) =>
  successResponse(200, "Training loaded", await getManagedTraining(session, params.id))
);

export const PATCH = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to update the training" }, async ({ request, params, session }) => {
  const body = await request.json().catch(() => ({}));
  return successResponse(200, "Training updated", await updateManagedTraining(session, params.id, body, request));
});

export const DELETE = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to delete the training" }, async ({ params, session }) => {
  await deleteManagedTraining(session, params.id);
  return successResponse(200, "Training deleted", { id: params.id });
});
