import { successResponse, internalServerError } from "@/lib/infrastructure/apiResponse";
import { requireParentChild } from "@/lib/parents/parentAccess";
import { trainingsForPerson } from "@/lib/trainings/myTrainings";

export const dynamic = "force-dynamic";

/** GET ?studentId: trainings the guardian's child was registered for. */
export async function GET(request) {
  try {
    const { student, error } = await requireParentChild(new URL(request.url).searchParams.get("studentId"));
    if (error) return error;
    return successResponse(200, "Trainings loaded", { trainings: await trainingsForPerson({ studentId: student._id }) });
  } catch (error) {
    console.error("GET /api/parent/trainings error:", error);
    return internalServerError("Failed to load trainings");
  }
}
