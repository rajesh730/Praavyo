import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { studentPoints } from "@/lib/points/studentPoints";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";

/** The signed-in student's own points, activity by activity. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load your points" }, async ({ session }) => {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return successResponse(200, "Loaded", await studentPoints(student._id));
});
