import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import "@/models/Student";
import "@/models/User";
import { notifyTalentOrganizerOfSchoolDecision, notifyTalentStudentOfRequest } from "@/lib/notifications/talentDiscoveryNotifications";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load talent requests" }, async ({ session }) => {
  const rows = await TalentDiscoveryRequest.find({ school: session.user.id, status: { $in: ["PENDING_SCHOOL", "PENDING_STUDENT", "ACCEPTED", "DECLINED"] } })
    .populate("student", "name grade")
    .populate("organizer", "organizationName name")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return successResponse(200, "School talent requests loaded", { requests: rows.map((row) => ({ id: String(row._id), student: { id: String(row.student?._id || ""), name: row.student?.name || "Student", grade: row.student?.grade || "" }, organizer: { id: String(row.organizer?._id || ""), name: row.organizer?.organizationName || row.organizer?.name || "An organisation" }, category: row.category, item: row.item, opportunityTitle: row.opportunityTitle, message: row.message || "", status: row.status, schoolDecision: row.schoolDecision, createdAt: row.createdAt })) });
});

export const PATCH = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to decide talent request" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  const requestId = String(body?.requestId || "");
  const decision = String(body?.decision || "").toUpperCase();
  if (!mongoose.Types.ObjectId.isValid(requestId) || !["APPROVE", "DECLINE"].includes(decision)) throw new APIError("Choose a valid talent request and decision", 400, "VALIDATION_ERROR");
  const approved = decision === "APPROVE";
  const row = await TalentDiscoveryRequest.findOneAndUpdate(
    { _id: requestId, school: session.user.id, status: "PENDING_SCHOOL" },
    {
      $set: {
        schoolDecision: approved ? "APPROVED" : "DECLINED",
        schoolDecidedAt: new Date(),
        schoolDecidedBy: session.user.id,
        status: approved ? "PENDING_STUDENT" : "DECLINED",
      },
    },
    { new: true, runValidators: true }
  );
  if (!row) throw new APIError("Talent request not found", 404, "NOT_FOUND");
  runAfterResponse(() => Promise.all([
    notifyTalentStudentOfRequest(row, { approved }),
    notifyTalentOrganizerOfSchoolDecision(row, { approved }),
  ]));
  return successResponse(200, approved ? "Request forwarded to student" : "Request declined", { status: row.status });
});

