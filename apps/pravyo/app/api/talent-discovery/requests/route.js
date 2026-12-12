import mongoose from "mongoose";
import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import { runAfterResponse } from "@/lib/afterResponse";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import "@/models/Student";
import "@/models/User";
import { isTalentProfileDiscoverable, talentCategory } from "@/lib/talentDiscovery";
import { notifyTalentSchoolOfRequest, notifyTalentStudentOfRequest } from "@/lib/talentDiscoveryNotifications";

export const dynamic = "force-dynamic";

function serializeRequest(row) {
  const accepted = row.status === "ACCEPTED";
  const student = accepted ? row.student : null;
  return {
    id: String(row._id),
    category: row.category,
    item: row.item,
    opportunityTitle: row.opportunityTitle,
    message: row.message || "",
    status: row.status,
    schoolDecision: row.schoolDecision,
    createdAt: row.createdAt,
    acceptedAt: row.acceptedAt || null,
    school: row.school ? { name: row.school.schoolName || "School", district: row.school.district || "" } : null,
    student: student ? {
      name: student.name || "Student",
      grade: student.grade || "",
      school: student.school?.schoolName || "Independent student",
      portfolioUrl: `/students/${student._id}`,
    } : null,
  };
}

export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to load talent requests" }, async ({ session }) => {
  const rows = await TalentDiscoveryRequest.find({ organizer: session.user.id })
    .populate("school", "schoolName district")
    .populate({ path: "student", select: "_id name grade school", populate: { path: "school", select: "schoolName district" } })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  return successResponse(200, "Talent requests loaded", { requests: rows.map(serializeRequest) });
});

export const POST = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to send talent request" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  const profileId = String(body?.profileId || "");
  const category = String(body?.category || "").trim().toUpperCase();
  const item = String(body?.item || "").trim();
  const opportunityTitle = String(body?.opportunityTitle || "").replace(/\s+/g, " ").trim().slice(0, 140);
  const message = String(body?.message || "").replace(/\s+/g, " ").trim().slice(0, 800);
  if (!mongoose.Types.ObjectId.isValid(profileId) || !talentCategory(category) || !item || !opportunityTitle) {
    throw new APIError("Choose a valid talent result and opportunity title", 400, "VALIDATION_ERROR");
  }

  const profile = await StudentTalentProfile.findById(profileId)
    .populate({ path: "student", select: "_id name grade school status isDeleted", populate: { path: "school", select: "schoolName district status" } })
    .lean();
  const student = profile?.student;
  if (!profile || !student || student.isDeleted || student.status === "INACTIVE" || !isTalentProfileDiscoverable(profile, student)) {
    throw new APIError("This talent result is no longer available", 404, "NOT_FOUND");
  }
  // The talent must be one the student actually listed (built-in or added).
  if (!(profile.categories || []).some((area) => area.category === category && area.item === item)) {
    throw new APIError("This student has not listed that talent", 400, "VALIDATION_ERROR");
  }
  const schoolId = student.school?._id || student.school || null;
  const currentSchoolFlow = Boolean(schoolId && student.status === "ACTIVE");
  const duplicate = await TalentDiscoveryRequest.exists({ organizer: session.user.id, profile: profile._id, category, item, status: { $in: ["PENDING_SCHOOL", "PENDING_STUDENT"] } });
  if (duplicate) throw new APIError("You already have an open request for this student talent", 409, "DUPLICATE_REQUEST");

  const created = await TalentDiscoveryRequest.create({
    organizer: session.user.id,
    student: student._id,
    profile: profile._id,
    school: schoolId,
    category,
    item,
    opportunityTitle,
    message,
    status: currentSchoolFlow ? (profile.schoolApproval?.status === "APPROVED" ? "PENDING_STUDENT" : "PENDING_SCHOOL") : "PENDING_STUDENT",
    schoolDecision: currentSchoolFlow && profile.schoolApproval?.status !== "APPROVED" ? "PENDING" : "APPROVED",
  });

  if (currentSchoolFlow) {
    runAfterResponse(() => Promise.all([
      notifyTalentSchoolOfRequest(created),
      ...(created.status === "PENDING_STUDENT" ? [notifyTalentStudentOfRequest(created)] : []),
    ]));
  }

  return successResponse(201, "Opportunity request sent", { request: { id: String(created._id), status: created.status } });
});

