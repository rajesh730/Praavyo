import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { announceSubmission, assertActiveOrganizer } from "@/lib/talent/organizerReviews";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import { resolveTalentItem } from "@/lib/talent/talentCatalog";
import { assertSelectedSchoolsActive, cleanAudienceTargeting } from "@/lib/schools/schoolAudience";

export const dynamic = "force-dynamic";

const TYPES = ["TALENT_REQUEST", "AUDITION", "SCHOLARSHIP", "WORKSHOP", "OTHER"];
const clean = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
const idOf = (value) => String(value?._id || value || "");

function serialize(row, counts = {}) {
  const now = Date.now();
  const expired = (row.registrationDeadline && new Date(row.registrationDeadline).getTime() < now) || (row.eventDate && new Date(row.eventDate).getTime() < now);
  return {
    id: idOf(row._id),
    title: row.title,
    reviewReason: row.status === "REJECTED" ? row.reviewReason || "" : "",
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
    assertActiveOrganizer(session);
    const body = await request.json().catch(() => ({}));
    const title = clean(body.title, 160);
    const description = clean(body.description, 1600);
    const opportunityType = String(body.opportunityType || "TALENT_REQUEST").toUpperCase();
    const category = clean(body.category, 40).toUpperCase();
    const requestedTalent = clean(body.talent, 100);
    const targeting = cleanAudienceTargeting(body.targeting || {});
    const registrationDeadline = body.registrationDeadline ? new Date(body.registrationDeadline) : null;
    const eventDate = body.eventDate ? new Date(body.eventDate) : null;
    if (!title || !description || !category || !requestedTalent || !TYPES.includes(opportunityType)) {
      throw new APIError("Complete the opportunity details before sending", 400, "VALIDATION_ERROR");
    }
    // Built-in or organiser-added talent, stored with its canonical spelling.
    const talent = await resolveTalentItem(category, requestedTalent);
    if (!talent) throw new APIError("Choose a talent from the selected category, or add it as a new talent first", 400, "VALIDATION_ERROR");
    if (registrationDeadline && Number.isNaN(registrationDeadline.getTime())) throw new APIError("Choose a valid registration deadline", 400, "VALIDATION_ERROR");
    if (eventDate && Number.isNaN(eventDate.getTime())) throw new APIError("Choose a valid event date", 400, "VALIDATION_ERROR");
    if (registrationDeadline && registrationDeadline.getTime() < Date.now()) throw new APIError("Registration deadline must be in the future", 400, "VALIDATION_ERROR");
    if (eventDate && registrationDeadline && registrationDeadline > eventDate) throw new APIError("Registration deadline cannot be after the event date", 400, "VALIDATION_ERROR");

    await assertSelectedSchoolsActive(targeting);

    const details = {
      title,
      opportunityType,
      category,
      talent,
      description,
      targeting,
      eligibleGrades: Array.isArray(body.eligibleGrades) ? body.eligibleGrades.map((grade) => clean(grade, 40)).filter(Boolean).slice(0, 20) : [],
      registrationDeadline,
      eventDate,
      // Schools see nothing until the Super Admin approves it.
      status: "PENDING",
      submittedAt: new Date(),
      reviewReason: "",
    };
    // With an id: a corrected version of one that is not approved yet.
    let opportunity;
    if (body.id) {
      if (!mongoose.Types.ObjectId.isValid(String(body.id))) throw new APIError("Opportunity not found", 404, "NOT_FOUND");
      opportunity = await TalentOpportunity.findOneAndUpdate(
        { _id: String(body.id), organizer: session.user.id, status: { $in: ["PENDING", "REJECTED"] } },
        { $set: details },
        { new: true, runValidators: true }
      );
      if (!opportunity) throw new APIError("An approved opportunity can no longer be changed. Close it and send a new one.", 409, "ALREADY_APPROVED");
    } else {
      opportunity = await TalentOpportunity.create({ organizer: session.user.id, ...details });
    }
    await announceSubmission({ kind: "OPPORTUNITY", id: opportunity._id, title, session, request });
    return successResponse(201, "Opportunity sent to Praavyo for approval", { opportunity: serialize(opportunity) });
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
    // Only what Praavyo approved can be closed or opened again.
    if (!["PUBLISHED", "CLOSED"].includes(opportunity.status)) {
      throw new APIError("Praavyo has not approved this opportunity yet", 409, "NEEDS_APPROVAL");
    }
    if (status === "PUBLISHED" && isExpired(opportunity)) {
      throw new APIError("This opportunity cannot be reopened after its deadline or opportunity date", 409, "OPPORTUNITY_EXPIRED");
    }
    opportunity.status = status;
    opportunity.closedAt = status === "CLOSED" ? new Date() : null;
    await opportunity.save();
    return successResponse(200, status === "CLOSED" ? "Opportunity closed" : "Opportunity published", { opportunity: serialize(opportunity) });
  }
);
