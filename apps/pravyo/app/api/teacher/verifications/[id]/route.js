import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import { notifyStudentOfDecision, teacherCanVerifyAt } from "@/lib/portfolio/portfolioVerification";

export const dynamic = "force-dynamic";

/**
 * POST — the teacher answers a request: { decision: "VERIFY" | "DECLINE", note }.
 * Only the teacher who was asked, and only while they still work at that
 * school. The student hears the answer in their bell.
 */
export const POST = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to save your answer" }, async ({ request, session, params }) => {
  if (!mongoose.Types.ObjectId.isValid(params.id)) throw new APIError("Request not found", 404, "NOT_FOUND");
  const body = (await request.json().catch(() => null)) || {};
  const decision = String(body.decision || "").toUpperCase();
  if (!["VERIFY", "DECLINE"].includes(decision)) throw new APIError("Choose verify or decline", 400, "VALIDATION_ERROR");

  const entry = await PortfolioEntry.findOne({
    _id: params.id,
    "verification.teacher": session.user.id,
    "verification.status": "REQUESTED",
    isDeleted: { $ne: true },
  });
  if (!entry) throw new APIError("This request is no longer open", 404, "NOT_FOUND");

  const schoolId = entry.verification.school;
  if (!(await teacherCanVerifyAt(session.user.id, schoolId))) {
    throw new APIError("You no longer work at the school this request was sent through", 403, "FORBIDDEN");
  }

  const [teacher, school] = await Promise.all([
    Teacher.findById(session.user.id).select("name").lean(),
    User.findById(schoolId).select("schoolName name").lean(),
  ]);
  const byName = [teacher?.name || "Your teacher", school?.schoolName || school?.name].filter(Boolean).join(", ");
  const verified = decision === "VERIFY";

  entry.verification.status = verified ? "VERIFIED" : "DECLINED";
  entry.verification.decidedAt = new Date();
  entry.verification.decidedByName = byName;
  entry.verification.note = String(body.note || "").replace(/\s+/g, " ").trim().slice(0, 300);
  await entry.save();

  if (entry.student) {
    const student = await Student.findById(entry.student).select("_id school").lean();
    await notifyStudentOfDecision(student, entry, { verified, byName });
  }
  return successResponse(200, verified ? "Entry verified" : "Request declined", { id: String(entry._id) });
});
