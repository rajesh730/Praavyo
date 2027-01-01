import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";
import { decidesAlone, hasParentToAsk, planVisibility, requestParentYes } from "@/lib/students/profileVisibility";
import { cleanStudentPublicProfileInput, serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";

export const dynamic = "force-dynamic";

async function studentForSession(session) {
  return Student.findOne(buildOwnRecordsLookupForSession(session)).select("_id name grade school status dateOfBirth publicProfile").lean();
}

/** `alone`: no parent has to say yes before the whole internet. */
const shown = (student) => ({ ...serializeStudentPublicProfile(student), alone: decidesAlone(student) });

export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load your public profile" }, async ({ session }) => {
  const student = await studentForSession(session);
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  return successResponse(200, "Public profile loaded", {
    publicProfile: shown(student),
    // Without a school, organisers reach the family by the parent's number, if there is one.
    contactByParentPhone: isIndependentStudentStatus(student.status),
  });
});

export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to save your public profile" }, async ({ request, session }) => {
  const student = await studentForSession(session);
  if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
  const { value, error } = cleanStudentPublicProfileInput(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  const now = new Date();
  const { visibility, ...words } = value;
  // A parent who was asked already is not asked again by saving the words.
  const waiting = visibility === "PUBLIC" && student.publicProfile?.internet?.status === "ASKED" && student.publicProfile.visibility === "PRAAVYO";
  const plan = visibility && !waiting ? planVisibility(student, visibility, now) : { set: {} };
  if (plan.ask && !(await hasParentToAsk(student._id))) {
    throw new APIError("A parent has to say yes first, and no parent is connected to your account on Praavyo yet. Choose Everyone on Praavyo for now.", 409, "NO_PARENT");
  }
  await Student.updateOne(
    // Not over an answer the parent gave in the same moment.
    { _id: student._id, "publicProfile.visibility": student.publicProfile?.visibility || { $in: [null, "PRIVATE"] } },
    {
      $set: { ...plan.set, ...Object.fromEntries(Object.entries(words).map(([field, saved]) => [`publicProfile.${field}`, saved])), "publicProfile.updatedAt": now },
      ...(plan.drop && { $unset: { "publicProfile.internet": 1 } }),
    },
    { runValidators: true },
  );
  if (plan.ask) await requestParentYes(student, now);
  return successResponse(200, plan.ask ? "Your parent has been asked" : "Profile saved", { publicProfile: shown(await studentForSession(session)) });
});
