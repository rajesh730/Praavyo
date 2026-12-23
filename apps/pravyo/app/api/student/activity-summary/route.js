import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import Student from "@/models/Student";
import Achievement from "@/models/Achievement";
import ParticipationRequest from "@/models/ParticipationRequest";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import User from "@/models/User";
import "@/models/Event";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";
import { serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";

function buildStudentLookup(session) {
  return {
    // Their own certificates and writing, so students with no school count too.
    ...buildOwnRecordsLookupForSession(session),
  };
}

export async function GET() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectDB();

    const student = await Student.findOne(buildStudentLookup(session))
      .select("name firstName lastName grade rollNumber username email school status iemisNumber publicProfile")
      .lean();

    if (!student) {
      return NextResponse.json(
        { success: false, message: "Student not found" },
        { status: 404 }
      );
    }

    const [school, schoolProfile, achievements, participationRequests, writings] =
      await Promise.all([
        student.school ? User.findById(student.school).select("schoolName schoolLocation").lean() : null,
        student.school
          ? SchoolShowcaseProfile.findOne({ school: student.school })
              .select("logoUrl coverImageUrl")
              .lean()
          : null,
        Achievement.find({
          student: student._id,
          ...getActiveCertificateFilter(),
        })
          .populate(
            "event",
            "title date eventScope publicResultsEnabled resultsPublished"
          )
          .sort({ awardedAt: -1, createdAt: -1 })
          .lean(),
        ParticipationRequest.find({
          student: student._id,
          status: { $in: ["APPROVED", "ENROLLED"] },
        })
          .select("event status approvedAt enrollmentConfirmedAt requestedAt")
          .lean(),
        SchoolMagazineArticle.find({
          authorStudent: student._id,
          isDeleted: { $ne: true },
        })
          .select(
            "status showOnSchoolWall isPublished isMagazinePublished isGlobalWallPublished magazineIssue publishedAt magazinePublishedAt createdAt updatedAt"
          )
          .lean(),
      ]);

    const writingSummary = writings.reduce(
      (summary, writing) => {
        const status = String(writing.status || "DRAFT").toUpperCase();
        const visibleOnSchoolWall =
          ["SUBMITTED", "APPROVED"].includes(status) &&
          writing.showOnSchoolWall !== false;
        const inMagazine =
          Boolean(writing.isMagazinePublished) && Boolean(writing.magazineIssue);

        summary.total += 1;
        summary.status[status] = (summary.status[status] || 0) + 1;
        if (visibleOnSchoolWall) summary.destinations.schoolWall += 1;
        if (writing.isPublished) summary.destinations.homepage += 1;
        if (inMagazine) summary.destinations.magazine += 1;
        if (writing.isGlobalWallPublished) summary.destinations.globalWall += 1;
        if (status === "APPROVED") summary.approved += 1;
        if (status === "SUBMITTED") summary.pendingReview += 1;
        if (status === "DRAFT") summary.drafts += 1;
        if (status === "REJECTED") summary.rejected += 1;
        return summary;
      },
      {
        total: 0,
        approved: 0,
        pendingReview: 0,
        drafts: 0,
        rejected: 0,
        status: {},
        destinations: {
          schoolWall: 0,
          homepage: 0,
          magazine: 0,
          globalWall: 0,
        },
      }
    );

    const publicProfile = serializeStudentPublicProfile(student);
    const publicProfileAvailable = publicProfile.visibility === "PUBLIC";

    const winsCount = achievements.filter((achievement) =>
      ["WINNER", "RUNNER_UP", "THIRD_PLACE"].includes(
        String(achievement.placement || "").toUpperCase()
      )
    ).length;

    const finalistCount = achievements.filter((achievement) =>
      ["FINALIST", "MERIT", "SPECIAL_MENTION"].includes(
        String(achievement.placement || "").toUpperCase()
      )
    ).length;

    return NextResponse.json(
      {
        success: true,
        data: {
          student: {
            id: String(student._id),
            name: student.name,
            grade: student.grade,
            rollNumber: student.rollNumber,
            iemisNumber: student.iemisNumber || "",
            username: student.username,
            email: student.email || "",
            independent: isIndependentStudentStatus(student.status),
            schoolName: school?.schoolName || (student.school ? "School" : ""),
            schoolLocation: school?.schoolLocation || "",
            schoolLogoUrl: schoolProfile?.logoUrl || schoolProfile?.coverImageUrl || "",
            publicProfile,
          },
          publicProfileAvailable,
          metrics: {
            achievementsCount: achievements.length,
            winsCount,
            finalistCount,
            certificatesCount: achievements.filter(
              (achievement) => Boolean(achievement.certificateUrl)
            ).length,
            registeredEventsCount: participationRequests.length,
            writingsCount: writingSummary.total,
          },
          writingSummary,
          achievements: achievements.map((achievement) => ({
            id: String(achievement._id),
            title: achievement.title,
            description: achievement.description || "",
            placement: achievement.placement,
            level: achievement.level,
            awardedAt: achievement.awardedAt,
            certificateUrl: achievement.certificateUrl || "",
            certificateCode: achievement.certificateCode || "",
            certificateIssuedAt: achievement.certificateIssuedAt || null,
            recipientName: achievement.certificateRecipientName || "",
            scorePercentage: achievement.scorePercentage || 0,
            totalScore: achievement.totalScore || 0,
            event: achievement.event
              ? {
                  id: String(achievement.event._id),
                  title: achievement.event.title,
                  date: achievement.event.date,
                }
              : null,
          })),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/student/activity-summary error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load student activity summary" },
      { status: 500 }
    );
  }
}
