import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { parentPhoneOf } from "@/lib/students/independentStudents";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";
import { cleanStudentPublicProfileInput, serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";

export const dynamic = "force-dynamic";

async function studentForSession(session) {
  return Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id status publicProfile parentContactNumber").lean();
}

export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load your public profile" }, async ({ session }) => {
  const student = await studentForSession(session);
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return successResponse(200, "Public profile loaded", {
    publicProfile: serializeStudentPublicProfile(student),
    // Without a school, people reach the family by this number.
    contactByParentPhone: isIndependentStudentStatus(student.status),
  });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to save your public profile" }, async ({ request, session }) => {
  const student = await studentForSession(session);
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  const { value, error } = cleanStudentPublicProfileInput(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  if (value.visibility === "PUBLIC" && isIndependentStudentStatus(student.status) && !parentPhoneOf(student)) {
    throw new APIError("Add your parent's phone number in Settings → Personal info first.", 403, "PARENT_PHONE_MISSING");
  }
  const updatedAt = new Date();
  await Student.updateOne(
    { _id: student._id },
    { $set: { "publicProfile.visibility": value.visibility, "publicProfile.headline": value.headline, "publicProfile.bio": value.bio, "publicProfile.updatedAt": updatedAt } },
    { runValidators: true },
  );
  return successResponse(200, "Public profile saved", {
    publicProfile: serializeStudentPublicProfile({ _id: student._id, publicProfile: { ...value, updatedAt } }),
  });
});
