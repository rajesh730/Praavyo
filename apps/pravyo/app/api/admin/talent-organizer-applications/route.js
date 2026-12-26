import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";

export const dynamic = "force-dynamic";

function serialize(row) {
  return { id: String(row._id), organizationName: row.organizationName, organizationType: row.organizationType, contactName: row.contactName, email: row.email, phone: row.phone, district: row.district, purpose: row.purpose, interests: row.interests || [], website: row.website || "", evidenceUrl: row.evidenceUrl || "", logoUrl: row.logoAsset ? `/api/media/r2/${row.logoAsset}` : "", status: row.status, createdAt: row.createdAt, reviewedAt: row.reviewedAt || null };
}

export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load organiser applications" }, async () => {
  const rows = await TalentOrganizerApplication.find({ status: "PENDING" }).sort({ createdAt: 1 }).limit(100).lean();
  return successResponse(200, "Organiser applications loaded", { applications: rows.map(serialize) });
});

