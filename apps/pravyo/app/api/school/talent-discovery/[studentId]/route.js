import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { serializeTalentProfile } from "@/lib/talent/talentDiscovery";

export const dynamic = "force-dynamic";

async function schoolStudent(studentId, schoolId) {
  if (!mongoose.Types.ObjectId.isValid(studentId)) throw new APIError("Student not found", 404, "NOT_FOUND");
  const student = await Student.findOne({ _id: studentId, school: schoolId, isDeleted: { $ne: true }, status: { $nin: ["INACTIVE", "TRANSFERRED_OUT"] } })
    .select("_id name grade school status")
    .lean();
  if (!student) throw new APIError("Student not found at this school", 404, "NOT_FOUND");
  return student;
}

export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load student talent settings" }, async ({ params, session }) => {
  const student = await schoolStudent(params.studentId, session.user.id);
  const profile = await StudentTalentProfile.findOne({ student: student._id }).lean();
  return successResponse(200, "Student talent settings loaded", {
    student: { id: String(student._id), name: student.name || "Student", grade: student.grade || "" },
    profile: serializeTalentProfile(profile || { student: student._id }, student),
  });
});

export const PATCH = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to save student talent approval" }, async ({ request, params, session }) => {
  const student = await schoolStudent(params.studentId, session.user.id);
  const body = await request.json().catch(() => null);
  const decision = String(body?.decision || "").toUpperCase();
  if (!["APPROVE", "DECLINE", "RESET"].includes(decision)) throw new APIError("Choose approve, decline, or reset", 400, "VALIDATION_ERROR");
  if (decision === "APPROVE" && body?.studentPermissionConfirmed !== true) {
    throw new APIError("Confirm that the student agreed before approving", 400, "STUDENT_PERMISSION_REQUIRED");
  }

  const profile = await StudentTalentProfile.findOneAndUpdate(
    { student: student._id },
    {
      $set: {
        "schoolApproval.status": decision === "APPROVE" ? "APPROVED" : decision === "DECLINE" ? "DECLINED" : "NONE",
        "schoolApproval.school": decision === "RESET" ? null : session.user.id,
        "schoolApproval.studentPermissionConfirmed": decision === "APPROVE" ? true : false,
        "schoolApproval.approvedBy": decision === "RESET" ? null : session.user.id,
        "schoolApproval.approvedAt": decision === "RESET" ? null : new Date(),
        "schoolApproval.note": String(body?.note || "").replace(/\s+/g, " ").trim().slice(0, 300),
      },
      $setOnInsert: { student: student._id },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  ).lean();

  return successResponse(200, decision === "APPROVE" ? "Student approved for talent discovery" : decision === "DECLINE" ? "Student removed from school approval" : "School approval reset", {
    profile: serializeTalentProfile(profile, student),
  });
});

