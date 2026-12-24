import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";
import Student from "@/models/Student";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { serializeTalentProfile } from "@/lib/talent/talentDiscovery";
import { resolveTalentCategories } from "@/lib/talent/talentCatalog";

export const dynamic = "force-dynamic";

async function ownStudent(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
    .select("_id name grade school status")
    .lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return student;
}

export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load talent settings" }, async ({ session }) => {
  const student = await ownStudent(session);
  const profile = await StudentTalentProfile.findOne({ student: student._id }).lean();
  return successResponse(200, "Talent settings loaded", {
    profile: serializeTalentProfile(profile || { student: student._id }, student),
    categories: profile?.categories || [],
    independent: !student.school || ["ALUMNI", "GRADUATED", "TRANSFERRED_OUT"].includes(student.status),
  });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to save talent settings" }, async ({ request, session }) => {
  const student = await ownStudent(session);
  const body = await request.json().catch(() => null);
  const categories = await resolveTalentCategories(body?.categories);
  // Without a school there is no switch: a public profile decides
  // (lib/talent/openStudents.js), so connecting to a school later opens nothing.
  const withoutSchool = isIndependentStudentStatus(student.status);
  const studentOptIn = !withoutSchool && body?.studentOptIn === true;
  if (studentOptIn && categories.length === 0) {
    throw new APIError("Choose at least one talent before opening opportunities", 400, "VALIDATION_ERROR");
  }

  const now = new Date();
  const existing = await StudentTalentProfile.findOne({ student: student._id }).lean();
  const profile = await StudentTalentProfile.findOneAndUpdate(
    { student: student._id },
    {
      $set: { categories, studentOptIn, studentOptedAt: studentOptIn ? (existing?.studentOptedAt || now) : null },
      $setOnInsert: { student: student._id },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();

  return successResponse(200, withoutSchool ? "Your talents are saved" : studentOptIn ? "You are open to opportunities" : "Talent discovery is off", {
    profile: serializeTalentProfile(profile, student),
    categories: profile?.categories || [],
  });
});

