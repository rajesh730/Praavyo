import { errorResponse, internalServerError, successResponse } from "@/lib/infrastructure/apiResponse";
import { parentAnswersAbsence, waitingForParent } from "@/lib/attendance/absenceNotes";
import { requireParentChild } from "@/lib/parents/parentAccess";
import { answerForParent, askOf } from "@/lib/students/profileVisibility";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";

/** GET ?studentId: what the child asks this parent. Empty for a parent who may not give permission. */
export async function GET(request) {
  try {
    const { student, permissions, error } = await requireParentChild(new URL(request.url).searchParams.get("studentId"));
    if (error) return error;
    if (!permissions.canGiveConsent) return successResponse(200, "Loaded", { profile: null, absences: [] });
    const [row, absences] = await Promise.all([Student.findById(student._id).select("publicProfile.visibility publicProfile.internet").lean(), waitingForParent(student._id)]);
    return successResponse(200, "Loaded", { profile: askOf(row || {}), absences });
  } catch (error) {
    console.error("GET /api/parent/permissions error:", error);
    return internalServerError("Failed to load");
  }
}

/** POST { what: "PROFILE" | "ABSENCE", id, yes } */
export async function POST(request) {
  try {
    const { student, context, error } = await requireParentChild(new URL(request.url).searchParams.get("studentId"), "canGiveConsent");
    if (error) return error;
    const { what, id, yes } = (await request.json().catch(() => null)) || {};
    if (typeof yes !== "boolean") return errorResponse(400, "Choose yes or no", "VALIDATION_ERROR");
    if (what === "PROFILE") await answerForParent({ studentId: student._id, parentId: context.parentId, yes });
    else if (what === "ABSENCE") await parentAnswersAbsence({ student, parentId: context.parentId, id, yes });
    else return errorResponse(400, "Choose what to answer", "VALIDATION_ERROR");
    return successResponse(200, "Saved", {});
  } catch (error) {
    if (error?.status && error.status < 500) return errorResponse(error.status, error.message, error.code);
    console.error("POST /api/parent/permissions error:", error);
    return internalServerError("Failed to save");
  }
}
