import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import User from "@/models/User";
import Achievement from "@/models/Achievement";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import "@/models/Event";
import "@/models/PerformanceProgram";
import "@/models/Training";
import { isActiveCertificateRecord } from "@/lib/events/certificates";
import {
  successResponse,
  errorResponse,
  internalServerError,
} from "@/lib/infrastructure/apiResponse";
import { requireApiSession } from "@/lib/auth/authz";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { academicYearDisplayLabel } from "@pravyo/core/nepaliDate";

function displayAcademicYear(year, yearStart) {
  return academicYearDisplayLabel(year, { yearStart });
}

// Tag an item (by its school + date) with the academic year whose enrollment
// window contains it, so the student can filter their history by year.
function findEnrollmentYear(enrollments, school, date) {
  if (!date) return { year: "", yearStart: null };
  const time = new Date(date).getTime();
  const schoolStr = String(school || "");

  const within = (entry) => {
    const start = entry.startedAt ? new Date(entry.startedAt).getTime() : -Infinity;
    const end = entry.endedAt ? new Date(entry.endedAt).getTime() : Infinity;
    return time >= start && time <= end;
  };

  const sameSchool = enrollments.find(
    (entry) => String(entry.school) === schoolStr && within(entry)
  );
  const anyMatch = sameSchool || enrollments.find(within);
  return anyMatch
    ? {
        year: displayAcademicYear(
          anyMatch.academicYear,
          anyMatch.academicYearStart,
        ),
        yearStart: anyMatch.academicYearStart ?? null,
      }
    : { year: "", yearStart: null };
}

export async function GET() {
  try {
    const { session, error } = await requireApiSession(["STUDENT"]);
    if (error) return error;

    await connectDB();

    // Was a hand-rolled copy of this query that omitted both status: "ACTIVE"
    // and the userId branch, so an inactive student could still read their
    // history and a userId-linked student could not. One canonical lookup now.
    // Lifelong students (graduated / transferred out) keep their journey too.
    const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
      .select("name grade school status enrollments platformStudentId")
      .lean();

    if (!student) return errorResponse(404, "Student profile not found");

    const enrollments = Array.isArray(student.enrollments)
      ? student.enrollments
      : [];

    // Resolve any missing school-name snapshots in one batch.
    const schoolIds = Array.from(
      new Set(enrollments.map((entry) => String(entry.school)).filter(Boolean))
    );
    const schools = await User.find({ _id: { $in: schoolIds } })
      .select("schoolName name")
      .lean();
    const schoolNameById = new Map(
      schools.map((s) => [String(s._id), s.schoolName || s.name || "School"])
    );

    const [achievementsRaw, writingsRaw] = await Promise.all([
      Achievement.find({ student: student._id })
        .sort({ awardedAt: -1 })
        .select("title placement level awardedAt certificateUrl certificateIssuedAt certificateRevokedAt certificateState performanceTitle school event program training")
        .populate("event", "title date eventScope resultsPublished")
        .populate("program", "title")
        .populate("training", "title")
        .lean(),
      SchoolMagazineArticle.find({
        authorStudent: student._id,
        isDeleted: { $ne: true },
        $or: [{ isPublished: true }, { status: "APPROVED" }],
      })
        .sort({ publishedAt: -1, updatedAt: -1 })
        .select("title school publishedAt updatedAt coverImage")
        .lean(),
    ]);

    const journey = enrollments
      .map((entry) => ({
        school: String(entry.school),
        schoolName:
          entry.schoolNameSnapshot ||
          schoolNameById.get(String(entry.school)) ||
          "School",
        grade: entry.grade,
        rollNumber: entry.rollNumber,
        academicYear: displayAcademicYear(
          entry.academicYear,
          entry.academicYearStart,
        ),
        academicYearStart: entry.academicYearStart ?? null,
        status: entry.status,
        startedAt: entry.startedAt,
        endedAt: entry.endedAt,
      }))
      .sort(
        (a, b) =>
          (b.academicYearStart ?? 0) - (a.academicYearStart ?? 0) ||
          new Date(b.startedAt) - new Date(a.startedAt)
      );

    // Results still being checked, and revoked certificates, are not shown.
    const issued = achievementsRaw.filter(
      (a) => !a.certificateRevokedAt && (isActiveCertificateRecord(a) || !a.event || a.event.resultsPublished)
    );
    const records = issued.map((a) => {
      const tag = findEnrollmentYear(
        enrollments,
        a.school,
        a.awardedAt || a.event?.date
      );
      return {
        id: String(a._id),
        title: a.title,
        placement: a.placement,
        level: a.level,
        awardedAt: a.awardedAt || a.event?.date || null,
        certificateUrl: isActiveCertificateRecord(a) ? a.certificateUrl : "",
        eventTitle: a.event?.title || a.training?.title || a.program?.title || "",
        kind: a.training ? "TRAINING" : a.program ? "PERFORMANCE" : "EVENT",
        schoolName: a.school ? schoolNameById.get(String(a.school)) || "School" : "",
        academicYear: tag.year,
        academicYearStart: tag.yearStart,
      };
    });

    // Achievements are prizes; every certificate, prize or not, is in the other.
    const achievements = records.filter((row) => (row.placement || "PARTICIPANT") !== "PARTICIPANT");
    const certificates = records.filter((row) => row.certificateUrl);

    const writings = writingsRaw.map((w) => {
      const date = w.publishedAt || w.updatedAt;
      const tag = findEnrollmentYear(enrollments, w.school, date);
      return {
        id: String(w._id),
        title: w.title,
        coverUrl: w.coverImage?.url || "",
        date,
        schoolName: w.school ? schoolNameById.get(String(w.school)) || "School" : "",
        academicYear: tag.year,
        academicYearStart: tag.yearStart,
      };
    });

    // The set of academic years available for filtering (from the journey,
    // plus any item that maps to a year outside the recorded journey).
    const yearMap = new Map();
    const addYear = (year, yearStart) => {
      if (yearStart === null || yearStart === undefined) return;
      if (!yearMap.has(yearStart)) {
        yearMap.set(yearStart, { year: year || String(yearStart), yearStart });
      }
    };
    journey.forEach((j) => addYear(j.academicYear, j.academicYearStart));
    records.forEach((a) => addYear(a.academicYear, a.academicYearStart));
    writings.forEach((w) => addYear(w.academicYear, w.academicYearStart));
    const years = Array.from(yearMap.values()).sort(
      (a, b) => b.yearStart - a.yearStart
    );

    return successResponse(200, "History loaded", {
      student: {
        name: student.name,
        grade: student.grade,
        status: student.status,
        platformStudentId: student.platformStudentId || "",
        schoolsCount: schoolIds.length,
      },
      years,
      journey,
      achievements,
      certificates,
      writings,
    });
  } catch (err) {
    console.error("GET /api/student/history error:", err);
    return internalServerError("Failed to load history");
  }
}
