import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import "@/models/User";
import { CAREER_FIELDS, loadCareerPage } from "@/lib/portfolio/careerPage";
import { serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";
import { cleanCv } from "@/lib/students/cv";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";

export const dynamic = "force-dynamic";

/** The student's own CV. Nobody else can ask for it: it may hold their phone and email. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load your CV" }, async ({ session }) => {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select(`${CAREER_FIELDS} +cv`).populate("school", "schoolName name").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  const { visibility, publicPath } = serializeStudentPublicProfile(student);
  return successResponse(200, "Loaded", {
    page: await loadCareerPage(student, { owner: true }),
    cv: student.cv || {},
    // The code on the CV opens a page that everyone can open, or is left out.
    publicPath: visibility === "PUBLIC" ? publicPath : "",
  });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not save your CV" }, async ({ request, session }) => {
  const { value, error } = cleanCv(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  const { matchedCount } = await Student.updateOne(buildOwnRecordsLookupForSession(session), { $set: { cv: value } }, { runValidators: true });
  if (!matchedCount) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return successResponse(200, "Saved", {});
});
