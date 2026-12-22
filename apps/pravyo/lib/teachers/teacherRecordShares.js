import crypto from "crypto";
import mongoose from "mongoose";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import TeacherRecordShare from "@pravyo/db/models/TeacherRecordShare";
import Achievement from "@/models/Achievement";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import "@/models/MediaAsset";
import { getActiveCertificateFilter } from "@/lib/events/certificates";

export const TEACHER_SHARE_DAYS = 30;

export function hashTeacherShareToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

export function createTeacherShareToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, tokenHash: hashTeacherShareToken(token) };
}

export function teacherSharePath(token) {
  return `/teacher-shares/${encodeURIComponent(String(token))}`;
}

export function isValidTeacherShareId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export async function teacherCanShareWithSchool(teacherId, schoolId) {
  if (!isValidTeacherShareId(schoolId)) return false;
  return Boolean(await User.exists({ _id: schoolId, role: "SCHOOL_ADMIN", isDeleted: { $ne: true } }));
}

export async function teacherRecordForShare(share) {
  const teacher = await Teacher.findOne({ _id: share.teacher, isDeleted: { $ne: true } })
    .select("_id name subject qualification publicProfile")
    .lean();
  if (!teacher) return null;

  const [memberships, certificates, verifiedEntries] = await Promise.all([
    TeacherMembership.find({ teacher: teacher._id })
      .select("school status designation employmentType dateOfJoining leftAt createdAt")
      .populate("school", "schoolName name")
      .sort({ dateOfJoining: -1, createdAt: -1 })
      .lean(),
    Achievement.find({ teacher: teacher._id, ...getActiveCertificateFilter() })
      .select("title school training certificateUrl certificateCode certificateIssuedAt awardedAt")
      .populate("school", "schoolName name")
      .populate("training", "title duration")
      .sort({ awardedAt: -1 })
      .lean(),
    PortfolioEntry.find({ teacher: teacher._id, ownerType: "TEACHER", "verification.status": "VERIFIED", isDeleted: { $ne: true } })
      .select("kind title organisation description skills startDate endDate link videoUrl media verification")
      .populate("media", "_id")
      .lean(),
  ]);

  return {
    teacher: {
      id: String(teacher._id),
      name: teacher.name || "Teacher",
      subject: teacher.subject || "",
      qualification: teacher.qualification || "",
    },
    schools: memberships.map((row) => ({
      id: String(row._id),
      schoolName: row.school?.schoolName || row.school?.name || "School",
      status: row.status,
      designation: row.designation || "Teacher",
      employmentType: row.employmentType || "",
      joinedAt: row.dateOfJoining || row.createdAt || null,
      leftAt: row.status === "LEFT" ? row.leftAt || null : null,
    })),
    certificates: certificates.map((row) => ({
      id: String(row._id),
      title: row.training?.title || row.title || "Training certificate",
      duration: row.training?.duration || "",
      schoolName: row.school?.schoolName || row.school?.name || "",
      trainedOn: row.awardedAt || null,
      issuedAt: row.certificateIssuedAt || null,
      code: row.certificateCode || "",
      url: row.certificateUrl || `/certificates/${row._id}`,
    })),
    entries: verifiedEntries.map((row) => ({
      id: String(row._id),
      kind: row.kind || "OTHER",
      title: row.title || "",
      organisation: row.organisation || "",
      description: row.description || "",
      skills: Array.isArray(row.skills) ? row.skills : [],
      startDate: row.startDate || null,
      endDate: row.endDate || null,
      link: row.link || "",
      videoUrl: row.videoUrl || "",
      media: Array.isArray(row.media) ? row.media.map((asset) => ({ id: String(asset?._id || asset), url: `/api/media/r2/${asset?._id || asset}` })) : [],
      trust: "VERIFIED",
    })),
  };
}
