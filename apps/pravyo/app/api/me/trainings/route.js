import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { trainingsForPerson } from "@/lib/trainings/myTrainings";

export const dynamic = "force-dynamic";

/** GET: the trainings the signed-in student or teacher was registered for. */
export const GET = defineRoute({ roles: ["STUDENT", "TEACHER"], errorMessage: "Failed to load your trainings" }, async ({ session }) => {
  let trainings = [];
  if (session.user.role === "TEACHER") {
    if (session.user.schoolId) trainings = await trainingsForPerson({ teacherId: session.user.id, schoolId: session.user.schoolId });
  } else {
    const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id").lean();
    if (student) trainings = await trainingsForPerson({ studentId: student._id });
  }
  return successResponse(200, "Trainings loaded", { trainings });
});
