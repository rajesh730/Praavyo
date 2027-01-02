import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import "@/models/User";
import Recommendation from "@pravyo/db/models/Recommendation";
import { LIFELONG_STATUSES } from "@pravyo/db/studentStatus";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { followNumbers } from "@/lib/chat/follows";
import { profileIdOf } from "@/lib/students/profileId";
import { cleanCareerInput, dreamWords, plannedSteps } from "@/lib/students/career";
import { CAREER_FIELDS, loadCareerPage, nextSteps } from "@/lib/portfolio/careerPage";
import { serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";

export const dynamic = "force-dynamic";

async function ownStudent(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select(CAREER_FIELDS).populate("school", "schoolName name").lean();
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return student;
}

/** The student's own career page. `?as=visitor`: exactly what a visitor gets. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load your profile" }, async ({ request, session }) => {
  const student = await ownStudent(session);
  student.profileId = await profileIdOf(student);
  const { visibility, publicPath } = serializeStudentPublicProfile(student);
  if (new URL(request.url).searchParams.get("as") === "visitor") {
    const [page, follow] = await Promise.all([loadCareerPage(student), followNumbers(student)]);
    return successResponse(200, "Loaded", { page: { ...page, follow }, visibility, publicPath });
  }
  const lifelong = LIFELONG_STATUSES.includes(student.status);
  const [page, follow, waiting, asked] = await Promise.all([
    loadCareerPage(student, { owner: true }),
    followNumbers(student),
    Recommendation.countDocuments({ student: student._id, status: "WRITTEN" }),
    Recommendation.exists({ student: student._id, status: { $in: ["ASKED", "WRITTEN", "HIDDEN"] } }),
  ]);
  const { dreams = [], lookingFor = "", after10 = "", after12 = "" } = student.publicProfile || {};
  return successResponse(200, "Loaded", {
    page: { ...page, follow },
    visibility,
    publicPath,
    steps: nextSteps(page, { waiting, asked: Boolean(asked), lifelong }),
    // The student's own words as written, and the questions for their grade.
    direction: { dreams, lookingFor, after10, after12, ...dreamWords(student.grade, { lifelong }), plan: plannedSteps(student.grade, { lifelong }) },
  });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not save your profile" }, async ({ request, session }) => {
  const { value, error } = cleanCareerInput(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  const student = await ownStudent(session);
  const changes = Object.fromEntries(Object.entries(value).map(([field, saved]) => [`publicProfile.${field}`, saved]));
  await Student.updateOne({ _id: student._id }, { $set: { ...changes, "publicProfile.updatedAt": new Date() } }, { runValidators: true });
  return successResponse(200, "Saved", {});
});
