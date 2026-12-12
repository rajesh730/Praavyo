import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import "@/models/Student";
import "@/models/User";
import { isTalentProfileDiscoverable, talentLabels, talentCategory, validTalentItem } from "@/lib/talentDiscovery";

export const dynamic = "force-dynamic";

function clean(value, max = 80) {
  return String(value || "").trim().slice(0, max);
}

export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to search talent" }, async ({ request }) => {
  const params = new URL(request.url).searchParams;
  const category = clean(params.get("category"), 40).toUpperCase();
  const item = clean(params.get("item"), 100);
  const district = clean(params.get("district"), 80).toLowerCase();
  const grade = clean(params.get("grade"), 40).toLowerCase();
  if (category && !talentCategory(category)) throw new APIError("Choose a valid talent category", 400, "VALIDATION_ERROR");
  if (item && (!category || !validTalentItem(category, item))) throw new APIError("Choose a valid talent area", 400, "VALIDATION_ERROR");

  const query = {
    $or: [
      { studentOptIn: true },
      { "schoolApproval.status": "APPROVED", "schoolApproval.studentPermissionConfirmed": true },
    ],
  };
  if (category) query["categories.category"] = category;
  if (item) query["categories.item"] = item;

  const profiles = await StudentTalentProfile.find(query)
    .populate({ path: "student", select: "grade school status isDeleted", populate: { path: "school", select: "schoolName district status" } })
    .sort({ updatedAt: -1 })
    .limit(200)
    .lean();

  const matches = profiles.filter((profile) => {
    const student = profile.student;
    if (!student || student.isDeleted || student.status === "INACTIVE") return false;
    if (!isTalentProfileDiscoverable(profile, student)) return false;
    if (district && !String(student.school?.district || "").toLowerCase().includes(district)) return false;
    if (grade && !String(student.grade || "").toLowerCase().includes(grade)) return false;
    return true;
  });

  const schoolCounts = new Map();
  for (const profile of matches) {
    const school = profile.student.school;
    const key = String(school?._id || "NO_SCHOOL");
    const current = schoolCounts.get(key) || { id: key, name: school?.schoolName || "Independent student", district: school?.district || "", count: 0 };
    current.count += 1;
    schoolCounts.set(key, current);
  }

  return successResponse(200, "Talent search complete", {
    total: matches.length,
    schools: [...schoolCounts.values()].sort((a, b) => b.count - a.count),
    // These are anonymous match handles, not student IDs. A club can ask for
    // an introduction, but cannot turn a search result into a public profile.
    matches: matches.map((profile) => ({
      id: String(profile._id),
      gradeBand: profile.student.grade || "",
      school: profile.student.school ? { name: profile.student.school.schoolName || "School", district: profile.student.school.district || "" } : null,
      talents: talentLabels(profile.categories || []),
      talentAreas: (profile.categories || []).map((area) => ({ category: area.category, item: area.item })),
    })),
  });
});

