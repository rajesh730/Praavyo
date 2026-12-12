import mongoose from "mongoose";
import { defineRoute } from "@/lib/routeHandler";
import { APIError, successResponse } from "@/lib/apiResponse";
import { runAfterResponse } from "@/lib/afterResponse";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import User from "@/models/User";
import { validTalentItem } from "@/lib/talentDiscovery";
import { notifyTalentOpportunityPublished } from "@/lib/talentOpportunities";

export const dynamic = "force-dynamic";

const TYPES = ["TALENT_REQUEST", "AUDITION", "SCHOLARSHIP", "WORKSHOP", "OTHER"];
const REACH_TYPES = ["NATIONWIDE", "PROVINCE", "DISTRICT", "MUNICIPALITY", "SELECTED_SCHOOLS"];
const clean = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
const idOf = (value) => String(value?._id || value || "");

function targetAudience(input = {}) {
  const reachType = String(input.reachType || "NATIONWIDE").toUpperCase();
  if (!REACH_TYPES.includes(reachType)) throw new APIError("Choose a valid audience", 400, "VALIDATION_ERROR");
  const selectedSchools = Array.isArray(input.selectedSchools)
    ? [...new Set(input.selectedSchools.map(idOf).filter((id) => mongoose.Types.ObjectId.isValid(id)))].slice(0, 100)
    : [];
  if (reachType === "SELECTED_SCHOOLS" && !selectedSchools.length) {
    throw new APIError("Select at least one school", 400, "VALIDATION_ERROR");
  }
  if (reachType === "PROVINCE" && !clean(input.province, 120)) throw new APIError("Choose a province", 400, "VALIDATION_ERROR");
  if (reachType === "DISTRICT" && !clean(input.district, 120)) throw new APIError("Choose a district", 400, "VALIDATION_ERROR");
  if (reachType === "MUNICIPALITY" && !clean(input.municipality, 120)) throw new APIError("Choose a municipality", 400, "VALIDATION_ERROR");
  return {
    reachType,
    province: reachType === "PROVINCE" ? clean(input.province, 120) : "",
    district: reachType === "DISTRICT" ? clean(input.district, 120) : "",
    municipality: reachType === "MUNICIPALITY" ? clean(input.municipality, 120) : "",
    selectedSchools: reachType === "SELECTED_SCHOOLS" ? selectedSchools : [],
  };
}

function serialize(row, counts = {}) {
  const now = Date.now();
  const expired = (row.registrationDeadline && new Date(row.registrationDeadline).getTime() < now) || (row.eventDate && new Date(row.eventDate).getTime() < now);
  return {
    id: idOf(row._id),
    title: row.title,
    opportunityType: row.opportunityType,
    category: row.category,
    talent: row.talent,
    description: row.description,
    targeting: row.targeting || { reachType: "NATIONWIDE" },
    eligibleGrades: row.eligibleGrades || [],
    registrationDeadline: row.registrationDeadline,
    eventDate: row.eventDate,
    status: row.status,
    registrationStatus: row.status === "CLOSED" ? "CLOSED" : expired ? "EXPIRED" : "OPEN",
    registrationCounts: counts,
    createdAt: row.createdAt,
    publishedAt: row.publishedAt,
  };
}

function isExpired(row) {
  const now = Date.now();
  return (row.registrationDeadline && new Date(row.registrationDeadline).getTime() < now) || (row.eventDate && new Date(row.eventDate).getTime() < now);
}

export const GET = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to load organiser opportunities" },
  async ({ session }) => {
    const rows = await TalentOpportunity.find({ organizer: session.user.id }).sort({ createdAt: -1 }).limit(100).lean();
    const ids = rows.map((row) => row._id);
    const grouped = await TalentDiscoveryRequest.aggregate([
      { $match: { opportunity: { $in: ids } } },
      { $group: { _id: { opportunity: "$opportunity", status: "$status" }, count: { $sum: 1 } } },
    ]);
    const byOpportunity = new Map();
    grouped.forEach((row) => {
      const key = idOf(row._id.opportunity);
      const current = byOpportunity.get(key) || {};
      current[row._id.status] = row.count;
      byOpportunity.set(key, current);
    });
    return successResponse(200, "Opportunities loaded", {
      opportunities: rows.map((row) => serialize(row, byOpportunity.get(idOf(row._id)) || {})),
    });
  }
);

export const POST = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to publish opportunity" },
  async ({ request, session }) => {
    if (!["APPROVED", "SUBSCRIBED"].includes(String(session.user.status || "").toUpperCase())) {
      throw new APIError("Your organisation account is not active yet", 403, "ACCOUNT_NOT_ACTIVE");
    }
    const body = await request.json().catch(() => ({}));
    const title = clean(body.title, 160);
    const description = clean(body.description, 1600);
    const opportunityType = String(body.opportunityType || "TALENT_REQUEST").toUpperCase();
    const category = clean(body.category, 40).toUpperCase();
    const talent = clean(body.talent, 100);
    const targeting = targetAudience(body.targeting || {});
    const registrationDeadline = body.registrationDeadline ? new Date(body.registrationDeadline) : null;
    const eventDate = body.eventDate ? new Date(body.eventDate) : null;
    if (!title || !description || !category || !talent || !TYPES.includes(opportunityType)) {
      throw new APIError("Complete the opportunity details before publishing", 400, "VALIDATION_ERROR");
    }
    if (!validTalentItem(category, talent)) throw new APIError("Choose a talent from the selected category", 400, "VALIDATION_ERROR");
    if (registrationDeadline && Number.isNaN(registrationDeadline.getTime())) throw new APIError("Choose a valid registration deadline", 400, "VALIDATION_ERROR");
    if (eventDate && Number.isNaN(eventDate.getTime())) throw new APIError("Choose a valid event date", 400, "VALIDATION_ERROR");
    if (registrationDeadline && registrationDeadline.getTime() < Date.now()) throw new APIError("Registration deadline must be in the future", 400, "VALIDATION_ERROR");
    if (eventDate && registrationDeadline && registrationDeadline > eventDate) throw new APIError("Registration deadline cannot be after the event date", 400, "VALIDATION_ERROR");

    if (targeting.reachType === "SELECTED_SCHOOLS") {
      const count = await User.countDocuments({
        _id: { $in: targeting.selectedSchools },
        role: "SCHOOL_ADMIN",
        status: { $in: ["APPROVED", "SUBSCRIBED"] },
      });
      if (count !== targeting.selectedSchools.length) throw new APIError("One or more selected schools are unavailable", 400, "VALIDATION_ERROR");
    }

    const opportunity = await TalentOpportunity.create({
      organizer: session.user.id,
      title,
      opportunityType,
      category,
      talent,
      description,
      targeting,
      eligibleGrades: Array.isArray(body.eligibleGrades) ? body.eligibleGrades.map((grade) => clean(grade, 40)).filter(Boolean).slice(0, 20) : [],
      registrationDeadline,
      eventDate,
      status: "PUBLISHED",
      publishedAt: new Date(),
    });
    const populated = await TalentOpportunity.findById(opportunity._id).populate("organizer", "organizationName name").lean();
    runAfterResponse(() => notifyTalentOpportunityPublished(populated));
    return successResponse(201, "Opportunity published", { opportunity: serialize(populated) });
  }
);

export const PATCH = defineRoute(
  { roles: ["ORGANIZER"], errorMessage: "Failed to update opportunity" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || "");
    const status = String(body.status || "").toUpperCase();
    if (!mongoose.Types.ObjectId.isValid(id) || !["PUBLISHED", "CLOSED"].includes(status)) {
      throw new APIError("Choose a valid opportunity and status", 400, "VALIDATION_ERROR");
    }
    const opportunity = await TalentOpportunity.findOne({ _id: id, organizer: session.user.id });
    if (!opportunity) throw new APIError("Opportunity not found", 404, "NOT_FOUND");
    if (status === "PUBLISHED" && isExpired(opportunity)) {
      throw new APIError("This opportunity cannot be reopened after its deadline or opportunity date", 409, "OPPORTUNITY_EXPIRED");
    }
    opportunity.status = status;
    opportunity.closedAt = status === "CLOSED" ? new Date() : null;
    await opportunity.save();
    if (status === "PUBLISHED") {
      const populated = await TalentOpportunity.findById(opportunity._id).populate("organizer", "organizationName name").lean();
      runAfterResponse(() => notifyTalentOpportunityPublished(populated));
    }
    return successResponse(200, status === "CLOSED" ? "Opportunity closed" : "Opportunity published", { opportunity: serialize(opportunity) });
  }
);
