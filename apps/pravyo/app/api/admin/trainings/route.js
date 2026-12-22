import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { createManagedTraining, listManagedTrainings } from "@/lib/trainings/trainingDesk";

export const dynamic = "force-dynamic";

// Praavyo: every training. Rules live in lib/trainings/trainingDesk.js.
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load trainings" }, async ({ session }) =>
  successResponse(200, "Trainings loaded", { trainings: await listManagedTrainings(session) })
);

export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to create the training" }, async ({ request, session }) => {
  const body = await request.json().catch(() => ({}));
  return successResponse(201, "Training created", await createManagedTraining(session, body, request));
});
