import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Teacher from "@/models/Teacher";
import {
  cleanTeacherPublicProfileInput,
  serializeTeacherPublicProfile,
} from "@/lib/portfolio/teacherPublicProfile";

export const dynamic = "force-dynamic";

const teacherForSession = (id) => Teacher.findById(id).select("_id publicProfile").lean();

export const GET = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to load your public profile" }, async ({ session }) => {
  const teacher = await teacherForSession(session.user.id);
  if (!teacher) throw new APIError("Teacher account not found", 404, "NOT_FOUND");

  return successResponse(200, "Public profile loaded", {
    publicProfile: serializeTeacherPublicProfile(teacher),
  });
});

export const PATCH = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to save your public profile" }, async ({ request, session }) => {
  const teacher = await teacherForSession(session.user.id);
  if (!teacher) throw new APIError("Teacher account not found", 404, "NOT_FOUND");

  const { value, error } = cleanTeacherPublicProfileInput(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");

  const updatedAt = new Date();
  await Teacher.updateOne(
    { _id: teacher._id },
    { $set: { "publicProfile.visibility": value.visibility, "publicProfile.headline": value.headline, "publicProfile.bio": value.bio, "publicProfile.updatedAt": updatedAt } },
    { runValidators: true },
  );

  return successResponse(200, "Public profile saved", {
    publicProfile: serializeTeacherPublicProfile({ _id: teacher._id, publicProfile: { ...value, updatedAt } }),
  });
});
