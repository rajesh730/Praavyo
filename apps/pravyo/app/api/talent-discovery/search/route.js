import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import Student from "@/models/Student";
import "@/models/User";
import { isTalentProfileDiscoverable, talentLabels, talentCategory } from "@/lib/talent/talentDiscovery";
import { findOpenStudents } from "@/lib/talent/openStudents";
import { resolveTalentItem } from "@/lib/talent/talentCatalog";
import { canonicalDistrict, canonicalProvince, provinceOfDistrict } from "@/lib/location/nepalLocations";
import { findAudienceSchoolIds } from "@/lib/schools/schoolAudience";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";

export const dynamic = "force-dynamic";

const MAX_RESULTS = 200;

function clean(value, max = 80) {
  return String(value || "").trim().slice(0, max);
}

/**
 * GET ?category&item&province&district&grade: anonymous talent matches, and
 * `openStudents`: students without a school who made themselves public.
 * Location and grade narrow the students first (standard names, exact grade:
 * "Grade 1" no longer also finds Grade 10-12), then talent profiles are read,
 * so the result cap never hides a match that fits the filters.
 */
export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to search talent" }, async ({ request }) => {
  const params = new URL(request.url).searchParams;
  const category = clean(params.get("category"), 40).toUpperCase();
  const rawItem = clean(params.get("item"), 100);
  const rawProvince = clean(params.get("province"), 80);
  const rawDistrict = clean(params.get("district"), 80);
  const rawGrade = clean(params.get("grade"), 40);

  if (category && !talentCategory(category)) throw new APIError("Choose a valid talent category", 400, "VALIDATION_ERROR");
  if (rawItem && !category) throw new APIError("Choose the talent category first", 400, "VALIDATION_ERROR");
  // A talent hidden later still matches the profiles that listed it.
  const item = rawItem ? (await resolveTalentItem(category, rawItem)) || rawItem : "";

  const province = rawProvince ? canonicalProvince(rawProvince) : "";
  if (rawProvince && !province) throw new APIError("Choose a province from the list", 400, "VALIDATION_ERROR");
  const district = rawDistrict ? canonicalDistrict(rawDistrict) : "";
  if (rawDistrict && !district) throw new APIError("Choose a district from the list", 400, "VALIDATION_ERROR");
  if (province && district && provinceOfDistrict(district) !== province) {
    throw new APIError(`${district} is not in ${province}`, 400, "VALIDATION_ERROR");
  }
  const grade = rawGrade ? normalizeGradeValue(rawGrade) : "";

  // They have no school, so no district: a place filter leaves them out.
  const openStudents = province || district ? [] : await findOpenStudents({ category, item, grade });

  const query = {
    $or: [
      { studentOptIn: true },
      { "schoolApproval.status": "APPROVED", "schoolApproval.studentPermissionConfirmed": true },
    ],
  };
  if (category) query["categories.category"] = category;
  if (item) query["categories.item"] = item;

  if (province || district || grade) {
    const studentQuery = { isDeleted: { $ne: true }, status: { $ne: "INACTIVE" } };
    if (province || district) {
      const schoolIds = await findAudienceSchoolIds(
        district ? { reachType: "DISTRICT", district } : { reachType: "PROVINCE", province }
      );
      if (schoolIds.length === 0) return successResponse(200, "Talent search complete", { total: openStudents.length, schools: [], matches: [], openStudents });
      studentQuery.school = { $in: schoolIds };
    }
    const students = await Student.find(studentQuery).select("_id grade").lean();
    const studentIds = students
      .filter((student) => !grade || normalizeGradeValue(student.grade) === grade)
      .map((student) => student._id);
    if (studentIds.length === 0) return successResponse(200, "Talent search complete", { total: openStudents.length, schools: [], matches: [], openStudents });
    query.student = { $in: studentIds };
  }

  const profiles = await StudentTalentProfile.find(query)
    .populate({ path: "student", select: "grade school status isDeleted", populate: { path: "school", select: "schoolName province district status" } })
    .sort({ updatedAt: -1 })
    .limit(MAX_RESULTS)
    .lean();

  const matches = profiles.filter((profile) => {
    const student = profile.student;
    if (!student || student.isDeleted || student.status === "INACTIVE") return false;
    return isTalentProfileDiscoverable(profile, student);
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
    total: matches.length + openStudents.length,
    openStudents,
    capped: profiles.length === MAX_RESULTS,
    schools: [...schoolCounts.values()].sort((a, b) => b.count - a.count),
    // These are anonymous match handles, not student IDs. A club can ask for
    // an introduction, but cannot turn a search result into a public profile.
    matches: matches.map((profile) => ({
      id: String(profile._id),
      gradeBand: profile.student.grade || "",
      school: profile.student.school
        ? { name: profile.student.school.schoolName || "School", district: profile.student.school.district || "", province: profile.student.school.province || "" }
        : null,
      talents: talentLabels(profile.categories || []),
      talentAreas: (profile.categories || []).map((area) => ({ category: area.category, item: area.item })),
    })),
  });
});
