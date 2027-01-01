import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { sendAbsence, studentAttendance, takeBackAbsence } from "@/lib/attendance/absenceNotes";
import { buildStudentLookupForSession } from "@/lib/students/studentIdentity";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";

async function ownStudent(session) {
  const student = await Student.findOne(buildStudentLookupForSession(session)).select("name grade school status").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return student;
}

/** The student's own days and absence notes. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load attendance" }, async ({ request, session }) => {
  const query = new URL(request.url).searchParams;
  return successResponse(200, "Loaded", await studentAttendance(await ownStudent(session), query.get("from"), query.get("to")));
});

/** "I will be absent". */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not send the note" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  return successResponse(201, "Sent", await sendAbsence({ student: await ownStudent(session), body }));
});

/** Take a note back that nobody has accepted yet. */
export const DELETE = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not take the note back" }, async ({ request, session }) => {
  await takeBackAbsence({ student: await ownStudent(session), id: new URL(request.url).searchParams.get("id") });
  return successResponse(200, "Taken back", {});
});
