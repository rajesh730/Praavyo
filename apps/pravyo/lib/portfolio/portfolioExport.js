import Achievement from "@/models/Achievement";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import User from "@/models/User";
import "@/models/MediaAsset";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import { resolvePortfolioOwner } from "@/lib/portfolio/portfolio";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";

const safeDate = (value) => value || null;

export async function buildPortfolioExportData(session, selectedIds = []) {
  const owner = await resolvePortfolioOwner(session);
  const rows = await PortfolioEntry.find({ ...owner.filter, isDeleted: { $ne: true } })
    .populate("media", "_id")
    .sort({ startDate: -1, createdAt: -1 })
    .lean();

  const all = await attachCertificates(rows);
  const wanted = new Set(selectedIds.map(String));
  const entries = wanted.size ? all.filter((entry) => wanted.has(String(entry._id))) : all;
  // A certificate in the portfolio is exported there, not listed a second time.
  const inPortfolio = new Set(all.map((entry) => entry.certificateInfo?.id).filter(Boolean));

  const entryData = entries.map((entry) => ({
    id: String(entry._id),
    kind: entry.kind || "OTHER",
    customKind: entry.customKind || "",
    title: entry.title || "",
    organisation: entry.organisation || "",
    description: entry.description || "",
    skills: Array.isArray(entry.skills) ? entry.skills : [],
    startDate: safeDate(entry.startDate),
    endDate: safeDate(entry.endDate),
    link: entry.link || "",
    videoUrl: entry.videoUrl || "",
    visibility: entry.visibility || "PRIVATE",
    trust: entry.verification?.status === "VERIFIED" ? "VERIFIED" : "SELF_ADDED",
    media: Array.isArray(entry.media) ? entry.media.map((asset) => `/api/media/r2/${asset?._id || asset}`) : [],
  }));

  if (owner.ownerType === "TEACHER") {
    const [teacher, memberships, certificates] = await Promise.all([
      Teacher.findById(owner.teacher._id).select("name subject qualification").lean(),
      TeacherMembership.find({ teacher: owner.teacher._id }).select("school status designation employmentType dateOfJoining leftAt createdAt").populate("school", "schoolName name").sort({ dateOfJoining: -1, createdAt: -1 }).lean(),
      Achievement.find({ teacher: owner.teacher._id, ...getActiveCertificateFilter() }).select("title school training certificateCode certificateIssuedAt awardedAt").populate("school", "schoolName name").populate("training", "title duration").sort({ awardedAt: -1 }).lean(),
    ]);
    return {
      generatedAt: new Date().toISOString(),
      type: "TEACHER",
      profile: { name: teacher?.name || owner.name, subject: teacher?.subject || "", qualification: teacher?.qualification || "" },
      schools: memberships.map((row) => ({ school: row.school?.schoolName || row.school?.name || "School", status: row.status, designation: row.designation || "Teacher", employmentType: row.employmentType || "", joinedAt: safeDate(row.dateOfJoining || row.createdAt), leftAt: safeDate(row.leftAt) })),
      certificates: certificates.filter((row) => !inPortfolio.has(String(row._id))).map((row) => ({ title: row.training?.title || row.title || "Training certificate", duration: row.training?.duration || "", school: row.school?.schoolName || row.school?.name || "", trainedOn: safeDate(row.awardedAt), code: row.certificateCode || "" })),
      entries: entryData,
    };
  }

  const [student, schools] = await Promise.all([
    Student.findById(owner.student._id).select("name grade enrollments").lean(),
    User.find({ _id: { $in: (owner.student.enrollments || []).map((row) => row.school).filter(Boolean) } }).select("schoolName name").lean(),
  ]);
  const schoolNames = new Map(schools.map((school) => [String(school._id), school.schoolName || school.name || "School"]));
  return {
    generatedAt: new Date().toISOString(),
    type: "STUDENT",
    profile: { name: student?.name || owner.name, grade: student?.grade || "" },
    schools: (student?.enrollments || []).map((row) => ({ school: row.schoolNameSnapshot || schoolNames.get(String(row.school)) || "School", grade: row.grade || "", academicYear: row.academicYear || "", status: row.status || "" })),
    certificates: [],
    entries: entryData,
  };
}
