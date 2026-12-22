import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import TalentItem from "@pravyo/db/models/TalentItem";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import "@/models/User";
import { talentCategory } from "@/lib/talent/talentDiscovery";

export const dynamic = "force-dynamic";

/**
 * GET: every talent organisers added, newest first, with who added it and how
 * many student profiles and opportunities use it.
 */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load added talents" }, async () => {
  const rows = await TalentItem.find({})
    .populate("createdBy", "name organizationName")
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();

  const pairs = rows.map((row) => ({ category: row.category, item: row.label }));
  const [profileUse, opportunityUse] = pairs.length
    ? await Promise.all([
        StudentTalentProfile.aggregate([
          { $unwind: "$categories" },
          { $match: { $or: pairs.map((pair) => ({ "categories.category": pair.category, "categories.item": pair.item })) } },
          { $group: { _id: { category: "$categories.category", item: "$categories.item" }, n: { $sum: 1 } } },
        ]),
        TalentOpportunity.aggregate([
          { $match: { $or: pairs.map((pair) => ({ category: pair.category, talent: pair.item })) } },
          { $group: { _id: { category: "$category", item: "$talent" }, n: { $sum: 1 } } },
        ]),
      ])
    : [[], []];
  const count = (list) => new Map(list.map((row) => [`${row._id.category}:${row._id.item}`, row.n]));
  const profiles = count(profileUse);
  const opportunities = count(opportunityUse);

  return successResponse(200, "Added talents loaded", {
    talents: rows.map((row) => {
      const key = `${row.category}:${row.label}`;
      return {
        id: String(row._id),
        category: row.category,
        categoryLabel: talentCategory(row.category)?.label || row.category,
        label: row.label,
        status: row.status,
        addedBy: row.createdBy?.organizationName || row.createdBy?.name || "Praavyo",
        createdAt: row.createdAt,
        studentProfiles: profiles.get(key) || 0,
        opportunities: opportunities.get(key) || 0,
      };
    }),
  });
});

/**
 * PATCH { id, status: "HIDDEN" | "ACTIVE" }: hide a talent from the lists
 * (records that already use it keep it) or bring it back.
 */
export const PATCH = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to update talent" }, async ({ request, session }) => {
  const body = await request.json().catch(() => ({}));
  const id = String(body?.id || "");
  const status = String(body?.status || "").toUpperCase();
  if (!mongoose.Types.ObjectId.isValid(id) || !["HIDDEN", "ACTIVE"].includes(status)) {
    throw new APIError("Choose a talent and hide or restore", 400, "VALIDATION_ERROR");
  }
  const row = await TalentItem.findByIdAndUpdate(
    id,
    status === "HIDDEN"
      ? { $set: { status, hiddenBy: session.user.id, hiddenAt: new Date() } }
      : { $set: { status, hiddenBy: null, hiddenAt: null } },
    { new: true }
  ).lean();
  if (!row) throw new APIError("Talent not found", 404, "NOT_FOUND");
  return successResponse(200, status === "HIDDEN" ? `"${row.label}" hidden` : `"${row.label}" restored`, {
    id: String(row._id),
    status: row.status,
  });
});
