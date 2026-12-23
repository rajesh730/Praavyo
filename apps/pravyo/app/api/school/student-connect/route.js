import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, errorResponse, successResponse } from "@/lib/infrastructure/apiResponse";
import { getSessionSchoolId, requireInstitutionRegistrationSession } from "@/lib/auth/authz";
import {
  connectAsNewStudent,
  mergeIntoSchoolRecord,
  previewConnection,
  schoolNameOf,
  studentForConnectCode,
} from "@/lib/students/schoolConnection";

export const dynamic = "force-dynamic";

/**
 * POST: connect a student's own Praavyo account, with the code they gave.
 *   { action: "check", code }                    who it is, before deciding
 *   { action: "add", code, ...student details }  not in the school's list yet
 *   { action: "merge", code, studentId }         already in the school's list
 */
export const POST = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to connect the student" }, async ({ request, session }) => {
  // The same rule as adding a student: approved or subscribed schools only.
  const { error: notAllowed } = await requireInstitutionRegistrationSession(session);
  if (notAllowed) return notAllowed;

  const { action, code, duplicateConfirmed = false, studentId, ...details } = (await request.json().catch(() => null)) || {};
  if (!["check", "add", "merge"].includes(action)) throw new APIError("Unknown action", 400, "VALIDATION_ERROR");

  const schoolId = getSessionSchoolId(session);
  const found = await studentForConnectCode({ code, schoolId });
  if (action === "check") return successResponse(200, "Student found", await previewConnection({ ...found, schoolId }));

  const common = {
    ...found,
    schoolId,
    schoolName: await schoolNameOf(schoolId),
    actor: { id: session.user.id, role: session.user.role, name: session.user.name },
  };
  const result = action === "add"
    ? await connectAsNewStudent({ ...common, details, duplicateConfirmed: duplicateConfirmed === true })
    : await mergeIntoSchoolRecord({ ...common, keptId: studentId });
  if (result.error) return errorResponse(result.error.status, result.error.message, result.error.code, result.error.details);
  return successResponse(200, "The student is connected", result.value);
});
