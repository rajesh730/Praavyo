import { defineRoute } from "@/lib/routeHandler";
import { successResponse } from "@/lib/apiResponse";
import User from "@/models/User";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to search schools" }, async ({ request }) => {
  const query = String(new URL(request.url).searchParams.get("query") || "").trim().slice(0, 80);
  if (query.length < 2) return successResponse(200, "Enter at least two characters", { schools: [] });
  const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const schools = await User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] }, $or: [{ schoolName: pattern }, { district: pattern }, { municipality: pattern }] })
    .select("_id schoolName district municipality province")
    .sort({ schoolName: 1 })
    .limit(20)
    .lean();
  return successResponse(200, "Schools loaded", { schools: schools.map((school) => ({ id: String(school._id), name: school.schoolName || "School", district: school.district || "", municipality: school.municipality || "", province: school.province || "" })) });
});
