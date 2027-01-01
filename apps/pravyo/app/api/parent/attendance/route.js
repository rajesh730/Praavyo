import { errorResponse, internalServerError, successResponse } from "@/lib/infrastructure/apiResponse";
import { sendAbsence, studentAttendance } from "@/lib/attendance/absenceNotes";
import { requireParentChild } from "@/lib/parents/parentAccess";

export const dynamic = "force-dynamic";

const refused = (error, words) => {
  if (error?.status && error.status < 500) return errorResponse(error.status, error.message, error.code);
  console.error("/api/parent/attendance error:", error);
  return internalServerError(words);
};

/** GET ?studentId&from&to: the child's days and absence notes. */
export async function GET(request) {
  try {
    const query = new URL(request.url).searchParams;
    const { student, permissions, error } = await requireParentChild(query.get("studentId"), "canViewPortfolio");
    if (error) return error;
    return successResponse(200, "Loaded", { ...(await studentAttendance(student, query.get("from"), query.get("to"))), maySend: permissions.canGiveConsent });
  } catch (error) {
    return refused(error, "Failed to load attendance");
  }
}

/** A parent sends the note alone: it goes straight to the class teacher and the school. */
export async function POST(request) {
  try {
    const { student, context, error } = await requireParentChild(new URL(request.url).searchParams.get("studentId"), "canGiveConsent");
    if (error) return error;
    const body = await request.json().catch(() => null);
    return successResponse(201, "Sent", await sendAbsence({ student, body, parentId: context.parentId }));
  } catch (error) {
    return refused(error, "Failed to send the note");
  }
}
