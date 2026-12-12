import mongoose from "mongoose";
import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import Student from "@/models/Student";
import User from "@/models/User";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { isTalentProfileDiscoverable } from "@/lib/talentDiscovery";
import { runAfterResponse } from "@/lib/afterResponse";
import { notifyTalentStudentOfRequest } from "@/lib/talentDiscoveryNotifications";
import { notifyGuardians } from "@/lib/parentNotifications";

export const dynamic = "force-dynamic";

const idOf = (value) => String(value?._id || value || "");

function openOpportunity(row) {
  const now = Date.now();
  return row.status === "PUBLISHED" && (!row.registrationDeadline || new Date(row.registrationDeadline).getTime() >= now) && (!row.eventDate || new Date(row.eventDate).getTime() >= now);
}

function serialize(row, registrations = []) {
  const now = Date.now();
  const expired = (row.registrationDeadline && new Date(row.registrationDeadline).getTime() < now) || (row.eventDate && new Date(row.eventDate).getTime() < now);
  return {
    id: idOf(row._id),
    title: row.title,
    opportunityType: row.opportunityType,
    category: row.category,
    talent: row.talent,
    description: row.description,
    eligibleGrades: row.eligibleGrades || [],
    registrationDeadline: row.registrationDeadline,
    eventDate: row.eventDate,
    status: row.status,
    registrationStatus: row.status === "CLOSED" ? "CLOSED" : expired ? "EXPIRED" : "OPEN",
    organizer: row.organizer?.organizationName || row.organizer?.name || "Approved organisation",
    registrations: registrations.map((registration) => ({
      id: idOf(registration._id),
      student: {
        id: idOf(registration.student),
        name: registration.student?.name || "Student",
        grade: registration.student?.grade || "",
      },
      status: registration.status,
      createdAt: registration.createdAt,
    })),
  };
}

export const GET = defineRoute(
  { roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load talent opportunities" },
  async ({ session }) => {
    const school = await User.findById(session.user.id)
      .select("_id province district municipality")
      .lean();
    if (!school) throw new APIError("School not found", 404, "NOT_FOUND");
    const opportunities = await TalentOpportunity.find({
      status: "PUBLISHED",
      $and: [
        { $or: [{ registrationDeadline: null }, { registrationDeadline: { $gte: new Date() } }] },
        { $or: [{ eventDate: null }, { eventDate: { $gte: new Date() } }] },
      ],
    }).populate("organizer", "organizationName name").sort({ publishedAt: -1 }).limit(100).lean();
    const targeted = opportunities.filter((opportunity) => {
      if (!openOpportunity(opportunity)) return false;
      const targeting = opportunity.targeting || {};
      const reachType = String(targeting.reachType || "NATIONWIDE").toUpperCase();
      if (reachType === "SELECTED_SCHOOLS") return (targeting.selectedSchools || []).some((id) => idOf(id) === idOf(school));
      if (reachType === "PROVINCE") return String(targeting.province || "").toLowerCase() === String(school.province || "").toLowerCase();
      if (reachType === "DISTRICT") return String(targeting.district || "").toLowerCase() === String(school.district || "").toLowerCase();
      if (reachType === "MUNICIPALITY") return String(targeting.municipality || "").toLowerCase() === String(school.municipality || "").toLowerCase();
      return true;
    });
    const registrations = await TalentDiscoveryRequest.find({
      school: school._id,
      opportunity: { $in: targeted.map((opportunity) => opportunity._id) },
      status: { $in: ["PENDING_STUDENT", "ACCEPTED", "DECLINED"] },
    }).populate("student", "_id name grade").sort({ createdAt: -1 }).lean();
    const byOpportunity = new Map();
    registrations.forEach((registration) => {
      const key = idOf(registration.opportunity);
      const current = byOpportunity.get(key) || [];
      current.push(registration);
      byOpportunity.set(key, current);
    });
    return successResponse(200, "Talent opportunities loaded", {
      opportunities: targeted.map((opportunity) => serialize(opportunity, byOpportunity.get(idOf(opportunity._id)) || [])),
    });
  }
);

export const POST = defineRoute(
  { roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to register student for opportunity" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
    const opportunityId = String(body.opportunityId || "");
    const studentId = String(body.studentId || "");
    if (!mongoose.Types.ObjectId.isValid(opportunityId) || !mongoose.Types.ObjectId.isValid(studentId)) {
      throw new APIError("Choose a valid opportunity and student", 400, "VALIDATION_ERROR");
    }
    const now = new Date();
    const opportunity = await TalentOpportunity.findOne({
      _id: opportunityId,
      status: "PUBLISHED",
      $and: [
        { $or: [{ registrationDeadline: null }, { registrationDeadline: { $gte: now } }] },
        { $or: [{ eventDate: null }, { eventDate: { $gte: now } }] },
      ],
    }).populate("organizer", "organizationName name").lean();
    if (!opportunity) throw new APIError("This opportunity is closed or no longer available", 409, "OPPORTUNITY_CLOSED");

    const student = await Student.findOne({
      _id: studentId,
      school: session.user.id,
      status: "ACTIVE",
      isDeleted: { $ne: true },
    }).select("_id name grade school").lean();
    if (!student) throw new APIError("Student is not part of this school", 403, "FORBIDDEN");
    if (opportunity.eligibleGrades?.length && !opportunity.eligibleGrades.includes(student.grade)) {
      throw new APIError("This student is outside the opportunity's eligible grades", 400, "GRADE_NOT_ELIGIBLE");
    }

    const profile = await StudentTalentProfile.findOne({ student: student._id }).lean();
    const matchingTalent = profile?.categories?.some((row) => row.category === opportunity.category && row.item === opportunity.talent);
    if (!profile || !matchingTalent || !isTalentProfileDiscoverable(profile, student)) {
      throw new APIError("The student must have this talent approved and permission confirmed before registration", 400, "TALENT_PERMISSION_REQUIRED");
    }
    const duplicate = await TalentDiscoveryRequest.exists({
      opportunity: opportunity._id,
      school: session.user.id,
      student: student._id,
      status: { $in: ["PENDING_STUDENT", "ACCEPTED"] },
    });
    if (duplicate) throw new APIError("This student is already registered for the opportunity", 409, "DUPLICATE_REGISTRATION");

    const registration = await TalentDiscoveryRequest.create({
      organizer: opportunity.organizer._id,
      opportunity: opportunity._id,
      student: student._id,
      profile: profile._id,
      school: session.user.id,
      category: opportunity.category,
      item: opportunity.talent,
      opportunityTitle: opportunity.title,
      message: opportunity.description,
      status: "PENDING_STUDENT",
      schoolDecision: "APPROVED",
      schoolDecidedAt: new Date(),
      schoolDecidedBy: session.user.id,
    });
    runAfterResponse(() => Promise.all([
      notifyTalentStudentOfRequest(registration),
      notifyGuardians({
        studentId: student._id,
        type: "GENERAL",
        title: "Your child was registered for an opportunity",
        message: (session.user.schoolName || "Your school") + " registered " + student.name + " for " + opportunity.title + ". The student must confirm participation.",
        href: "/parent/notifications",
        entityId: String(registration._id),
        dedupeKey: "talent-registration-" + String(registration._id),
        enforceCategoryPermission: false,
      }),
    ]));
    return successResponse(201, "Student registered. Student confirmation is now required.", {
      registration: { id: String(registration._id), status: registration.status },
    });
  }
);
