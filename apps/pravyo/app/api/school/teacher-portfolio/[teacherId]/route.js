import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import "@/models/MediaAsset";
import { serializePortfolioEntry } from "@/lib/portfolio/portfolio";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";

export const dynamic = "force-dynamic";

async function schoolTeacher(teacherId, schoolId) {
  if (!mongoose.Types.ObjectId.isValid(teacherId)) throw new APIError("Teacher not found", 404, "NOT_FOUND");
  const [teacher, membership] = await Promise.all([
    Teacher.findOne({ _id: teacherId, isDeleted: { $ne: true } }).select("_id name").lean(),
    TeacherMembership.findOne({ teacher: teacherId, school: schoolId }).select("_id status").lean(),
  ]);
  if (!teacher || !membership) throw new APIError("Teacher not found at this school", 404, "NOT_FOUND");
  return teacher;
}

export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load teacher portfolio" }, async ({ session, params }) => {
  const teacher = await schoolTeacher(params.teacherId, session.user.id);
  const rows = await PortfolioEntry.find({ teacher: teacher._id, ownerType: "TEACHER", isDeleted: { $ne: true } })
    .populate("media", "_id")
    .sort({ startDate: -1, createdAt: -1 })
    .lean();
  return successResponse(200, "Teacher portfolio loaded", {
    teacher: { id: String(teacher._id), name: teacher.name || "Teacher" },
    entries: (await attachCertificates(rows)).map(serializePortfolioEntry),
  });
});

export const POST = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to save teacher portfolio verification" }, async ({ request, session, params }) => {
  const teacher = await schoolTeacher(params.teacherId, session.user.id);
  const body = await request.json().catch(() => null);
  if (!body || !mongoose.Types.ObjectId.isValid(String(body.entryId || ""))) throw new APIError("Choose an entry", 400, "VALIDATION_ERROR");
  const decision = String(body.decision || "").toUpperCase();
  if (!["VERIFY", "DECLINE"].includes(decision)) throw new APIError("Choose verify or decline", 400, "VALIDATION_ERROR");
  const entry = await PortfolioEntry.findOne({ _id: body.entryId, teacher: teacher._id, ownerType: "TEACHER", isDeleted: { $ne: true } });
  if (!entry) throw new APIError("Portfolio entry not found", 404, "NOT_FOUND");
  if (entry.certificate) throw new APIError("This entry is already verified by its certificate", 400, "ALREADY_VERIFIED");
  const school = await User.findById(session.user.id).select("schoolName name").lean();
  const byName = school?.schoolName || school?.name || "School administrator";
  const verified = decision === "VERIFY";
  entry.verification = { status: verified ? "VERIFIED" : "DECLINED", method: "SCHOOL_ADMIN", school: session.user.id, decidedAt: new Date(), decidedByName: byName, note: String(body.note || "").replace(/\s+/g, " ").trim().slice(0, 300) };
  await entry.save();
  await notifyTeachers({
    teacherIds: [teacher._id],
    school: session.user.id,
    category: "ACHIEVEMENT",
    title: verified ? "Teacher portfolio entry verified" : "Teacher portfolio entry declined",
    message: verified ? `${byName} verified "${entry.title}".` : `${byName} did not verify "${entry.title}".`,
    href: "/teacher/journey/portfolio",
  });
  return successResponse(200, verified ? "Entry verified" : "Entry declined", { id: String(entry._id) });
});
