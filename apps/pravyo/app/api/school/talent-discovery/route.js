import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { serializeTalentProfile } from "@/lib/talent/talentDiscovery";

export const dynamic = "force-dynamic";

export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load school talent settings" }, async ({ session }) => {
  const students = await Student.find({ school: session.user.id, isDeleted: { $ne: true }, status: { $nin: ["INACTIVE", "TRANSFERRED_OUT"] } }).select("_id name grade school status").sort({ name: 1 }).limit(1000).lean();
  const profiles = await StudentTalentProfile.find({ student: { $in: students.map((student) => student._id) } }).lean();
  const byStudent = new Map(profiles.map((profile) => [String(profile.student), profile]));
  return successResponse(200, "School talent settings loaded", {
    students: students.map((student) => ({ id: String(student._id), name: student.name || "Student", grade: student.grade || "", profile: serializeTalentProfile(byStudent.get(String(student._id)) || { student: student._id }, student) })),
  });
});

