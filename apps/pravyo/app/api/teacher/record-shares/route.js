import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import User from "@/models/User";
import TeacherRecordShare from "@pravyo/db/models/TeacherRecordShare";
import {
  createTeacherShareToken,
  teacherCanShareWithSchool,
  teacherSharePath,
  TEACHER_SHARE_DAYS,
} from "@/lib/teachers/teacherRecordShares";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to load record shares" }, async ({ session }) => {
  const rows = await TeacherRecordShare.find({ teacher: session.user.id })
    .populate("school", "schoolName name")
    .sort({ createdAt: -1 })
    .lean();
  return successResponse(200, "Record shares loaded", {
    shares: rows.map((row) => ({
      id: String(row._id),
      schoolName: row.school?.schoolName || row.school?.name || "School",
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
      active: !row.revokedAt && new Date(row.expiresAt) > new Date(),
    })),
  });
});

export const POST = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to create a record share" }, async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  const schoolId = String(body?.schoolId || "");
  if (!(await teacherCanShareWithSchool(session.user.id, schoolId))) {
    throw new APIError("Choose a valid Praavyo school", 400, "VALIDATION_ERROR");
  }
  const active = await TeacherRecordShare.countDocuments({ teacher: session.user.id, revokedAt: null, expiresAt: { $gt: new Date() } });
  if (active >= 20) throw new APIError("You have 20 active share links. Revoke an old link before creating another.", 400, "LIMIT_REACHED");

  const { token, tokenHash } = createTeacherShareToken();
  const row = await TeacherRecordShare.create({
    teacher: session.user.id,
    school: schoolId,
    tokenHash,
    expiresAt: new Date(Date.now() + TEACHER_SHARE_DAYS * 24 * 60 * 60 * 1000),
  });
  const school = await User.findById(schoolId).select("schoolName name").lean();
  return successResponse(201, "Share link created", {
    share: {
      id: String(row._id),
      schoolName: school?.schoolName || school?.name || "School",
      href: teacherSharePath(token),
      expiresAt: row.expiresAt,
    },
  });
});
