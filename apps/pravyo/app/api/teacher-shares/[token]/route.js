import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import TeacherRecordShare from "@pravyo/db/models/TeacherRecordShare";
import { hashTeacherShareToken, teacherRecordForShare } from "@/lib/teachers/teacherRecordShares";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to open the teacher record" }, async ({ session, params }) => {
  const share = await TeacherRecordShare.findOne({
    tokenHash: hashTeacherShareToken(params.token),
    school: session.user.id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!share) throw new APIError("This teacher record link is expired, revoked, or not for your school", 404, "NOT_FOUND");
  share.lastViewedAt = new Date();
  await share.save();
  const record = await teacherRecordForShare(share);
  if (!record) throw new APIError("Teacher record not found", 404, "NOT_FOUND");
  return successResponse(200, "Teacher record loaded", { record });
});
