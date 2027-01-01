import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { notesForSchool, schoolAnswersAbsence } from "@/lib/attendance/absenceNotes";

export const dynamic = "force-dynamic";

/** Every absence note of the school, whichever class it is. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Could not load absence notes" }, async ({ session }) => successResponse(200, "Loaded", await notesForSchool(session.user.id)));

export const POST = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Could not save your answer" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  await schoolAnswersAbsence({ school: session.user.id, id: body?.id, yes: body?.yes === true, answer: body?.answer });
  return successResponse(200, "Saved", {});
});
