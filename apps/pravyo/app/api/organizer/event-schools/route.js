import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import mongoose from "mongoose";
import User from "@/models/User";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Failed to search schools" }, async ({ request }) => {
  const params = new URL(request.url).searchParams;
  // `ids`: names for the schools already chosen on a saved offer.
  const ids = String(params.get("ids") || "").split(",").filter((id) => mongoose.isValidObjectId(id)).slice(0, 500);
  const query = String(params.get("query") || "").trim().slice(0, 80);
  if (!ids.length && query.length < 2) return successResponse(200, "Enter at least two characters", { schools: [] });
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const schools = await User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] }, ...(ids.length ? { _id: { $in: ids } } : { $or: [{ schoolName: pattern }, { district: pattern }, { municipality: pattern }] }) })
    .select("_id schoolName district municipality province")
    .sort({ schoolName: 1 })
    .limit(ids.length || 20)
    .lean();
  return successResponse(200, "Schools loaded", { schools: schools.map((school) => ({ id: String(school._id), name: school.schoolName || "School", district: school.district || "", municipality: school.municipality || "", province: school.province || "" })) });
});
