import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import "@/models/User";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { notifyTalentOrganizerOfStudentDecision } from "@/lib/notifications/talentDiscoveryNotifications";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load talent opportunities" }, async ({ session }) => {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  const rows = await TalentDiscoveryRequest.find({ student: student._id, status: { $in: ["PENDING_STUDENT", "ACCEPTED", "DECLINED"] } })
    .populate("organizer", "name organizationName organizationType")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
  return successResponse(200, "Talent opportunities loaded", { requests: rows.map((row) => ({ id: String(row._id), category: row.category, item: row.item, opportunityTitle: row.opportunityTitle, message: row.message || "", status: row.status, organizer: row.organizer?.organizationName || row.organizer?.name || "Organiser", createdAt: row.createdAt, acceptedAt: row.acceptedAt || null })) });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to decide talent opportunity" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  const requestId = String(body?.requestId || "");
  const decision = String(body?.decision || "").toUpperCase();
  if (!mongoose.Types.ObjectId.isValid(requestId) || !["ACCEPT", "DECLINE"].includes(decision)) throw new APIError("Choose a valid opportunity and decision", 400, "VALIDATION_ERROR");
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id name").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  const row = await TalentDiscoveryRequest.findOne({ _id: requestId, student: student._id, status: "PENDING_STUDENT" }).populate("organizer", "name organizationName");
  if (!row) throw new APIError("Talent opportunity not found", 404, "NOT_FOUND");
  row.status = decision === "ACCEPT" ? "ACCEPTED" : "DECLINED";
  row.studentDecisionAt = new Date();
  row.acceptedAt = decision === "ACCEPT" ? new Date() : null;
  await row.save();
  runAfterResponse(() => notifyTalentOrganizerOfStudentDecision(row, {
    accepted: decision === "ACCEPT",
    organizerName: row.organizer?.organizationName || row.organizer?.name,
    studentName: student.name,
  }));
  return successResponse(200, decision === "ACCEPT" ? "Opportunity accepted" : "Opportunity declined", { status: row.status });
});

