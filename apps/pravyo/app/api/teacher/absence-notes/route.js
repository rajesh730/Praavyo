import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { notesForTeacher, teacherAnswersAbsence } from "@/lib/attendance/absenceNotes";

export const dynamic = "force-dynamic";

/** Absence notes that wait for the class teacher. The school can answer them too. */
export const GET = defineRoute({ roles: ["TEACHER"], errorMessage: "Could not load absence notes" }, async ({ session }) => successResponse(200, "Loaded", { notes: await notesForTeacher(session) }));

export const POST = defineRoute({ roles: ["TEACHER"], errorMessage: "Could not save your answer" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  await teacherAnswersAbsence({ session, id: body?.id, yes: body?.yes === true, answer: body?.answer });
  return successResponse(200, "Saved", {});
});
