import { NextResponse } from "next/server";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { notifySchoolMagazineSubmitted } from "@/lib/notifications/magazineNotifications";
import { normalizeSubmissionSource } from "@pravyo/core/writingSource";
import { findOpenMagazineIssue } from "@/lib/writing/magazineIssues";
import { buildAuthoredEraSnapshot } from "@/lib/students/studentEnrollment";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import {
  cleanupRemovedWritingMedia,
  resolveWritingCover,
} from "@/lib/writing/writingMedia";
import { normalizeWritingTags } from "@/lib/writing/writingTags";
import { WAITING_FOR_SCHOOL } from "@/lib/writing/studentWritings";
import { independentStatus, publicWritingMessage } from "@/lib/writing/independentWriting";
import { notifyAdminsOfWriting } from "@/lib/notifications/adminNotifications";
import { congratulateWriting } from "@/lib/notifications/pointNotifications";
import { APIError } from "@/lib/infrastructure/apiResponse";

function buildStudentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

export async function GET() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const student = await Student.findOne(buildStudentLookup(session))
      .select("_id school name grade rollNumber publicProfile.visibility")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    // The writing belongs to the student (her property), so it follows her across
    // schools — match by author only, not current school. Pieces written at a
    // school she has since left are flagged `isTransferredOut` so the UI can label
    // them ("written at X") and offer portfolio editing instead of school review.
    const currentSchoolId = String(student.school || "");
    const writings = await SchoolMagazineArticle.find({
      authorStudent: student._id,
      isDeleted: { $ne: true },
    })
      .populate("school", "schoolName")
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({
      writings: writings.map((article) => ({
          id: String(article._id),
          sourceType: "SCHOOL_MAGAZINE_ARTICLE",
          title: article.title,
          content: article.content,
          coverImage: article.coverImage?.url ? article.coverImage : null,
          tags: article.tags || [],
          schoolId: article.school?._id ? String(article.school._id) : "",
          schoolName:
            article.authorSchoolNameSnapshot ||
            article.school?.schoolName ||
            "",
          // No school: the student decides who sees it.
          independent: !article.school,
          isTransferredOut:
            Boolean(article.school) && String(article.school?._id || article.school || "") !==
            currentSchoolId,
          submissionSource: article.submissionSource || "FREE_WRITE",
          requestedIssue: article.requestedIssue ? String(article.requestedIssue) : "",
          status: article.status,
          reviewNote: article.reviewNote || "",
          isPublished: Boolean(article.isPublished),
          isMagazinePublished: Boolean(article.isMagazinePublished),
          magazineIssue: article.magazineIssue ? String(article.magazineIssue) : "",
          isFeatured: Boolean(article.isFeatured),
          showOnSchoolWall:
            article.status !== "DRAFT" && article.showOnSchoolWall !== false,
          isGlobalWallPublished: Boolean(article.isGlobalWallPublished),
          publicationScope: article.publicationScope || "SCHOOL_ONLY",
          submittedAt: article.submittedAt,
          firstSubmittedAt: article.firstSubmittedAt,
          lastResubmittedAt: article.lastResubmittedAt,
          revisionCount: Number(article.revisionCount || 0),
          reviewedAt: article.reviewedAt,
          publishedAt: article.publishedAt,
          updatedAt: article.updatedAt,
          createdAt: article.createdAt,
      })),
      student: {
        id: String(student._id),
        name: student.name,
        grade: student.grade,
        rollNumber: student.rollNumber,
        hasSchool: Boolean(student.school),
        profilePublic: student.publicProfile?.visibility === "PUBLIC",
      },
    });
  } catch (error) {
    console.error("GET /api/student/writings error:", error);
    return NextResponse.json(
      { message: "Failed to load student writings" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const student = await Student.findOne(buildStudentLookup(session))
      .select("_id school grade name enrollments publicProfile.visibility")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    const authoredEra = buildAuthoredEraSnapshot(student);

    const body = await request.json();
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    const school = student.school || null;
    // The magazine belongs to a school.
    const submissionSource = school ? normalizeSubmissionSource(body.submissionSource) : "FREE_WRITE";
    // Every new post starts OFF the school wall (owner, 2026-11-22): the
    // school or the grade's class teacher turns it on in the Publishing Desk.
    // A magazine piece never goes on the wall at all.
    const onWall = () => false;
    // The magazine it is written for: must be one still open for writing.
    const openIssue =
      submissionSource === "MAGAZINE"
        ? await findOpenMagazineIssue(student.school, body.requestedIssue)
        : null;
    const requestedIssue = openIssue?._id || null;
    const tags = normalizeWritingTags(body.tags);
    const resubmissionOf = String(
      body.resubmissionOf || body.articleId || body.id || ""
    ).trim();
    const requestedStatus =
      (!school || String(body.status || "").toUpperCase() === "SUBMITTED")
        ? "SUBMITTED"
        : "DRAFT";
    if (submissionSource === "MAGAZINE" && requestedStatus === "SUBMITTED" && !requestedIssue) {
      return NextResponse.json(
        { message: "Choose a magazine that is open for writing." },
        { status: 400 }
      );
    }

    let coverImage;
    try {
      coverImage = await resolveWritingCover({
        coverImage: body.coverImage,
        studentId: student._id,
        schoolId: student.school,
      });
    } catch (mediaError) {
      return NextResponse.json({ message: mediaError.message }, { status: 400 });
    }

    if (!title || !content) {
      return NextResponse.json(
        { message: "Title and content are required" },
        { status: 400 }
      );
    }

    if (school && /^[0-9a-f]{24}$/i.test(resubmissionOf)) {
      const article = await SchoolMagazineArticle.findOne({
        _id: resubmissionOf,
        school: student.school,
        authorStudent: student._id,
        status: "REJECTED",
        isDeleted: { $ne: true },
      });

      if (article) {
        const previousCover = article.coverImage || null;
        const submittedAt = requestedStatus === "SUBMITTED" ? new Date() : null;
        const previousStatus = article.status;

        // Stamp the authoring-era snapshot once if this doc predates it; never
        // overwrite, so the label reflects when it was first written.
        if (!article.authorSchoolNameSnapshot) {
          article.authorSchoolNameSnapshot = authoredEra.authorSchoolNameSnapshot;
          article.authorGrade = authoredEra.authorGrade;
          article.authorAcademicYear = authoredEra.authorAcademicYear;
          article.authorAcademicYearStart = authoredEra.authorAcademicYearStart;
        }

        article.title = title;
        article.content = content;
        article.coverImage = coverImage;
        article.tags = tags;
        article.status = requestedStatus;
        article.submissionSource = submissionSource;
        article.requestedIssue = requestedIssue;
        article.showOnSchoolWall = onWall(requestedStatus);
        article.isMagazinePublished = false;
        article.isPublished = false;
        article.magazinePublishedAt = null;
        article.publishedAt = null;

        if (requestedStatus === "SUBMITTED") {
          article.reviewNote = "";
          article.firstSubmittedAt =
            article.firstSubmittedAt || article.submittedAt || submittedAt;
          article.submittedAt = submittedAt;
          article.lastResubmittedAt = submittedAt;
          article.revisionCount = Number(article.revisionCount || 0) + 1;
          article.reviewedAt = null;
          article.reviewedBy = null;
        }

        await article.save();
        await resolveWritingCover({
          coverImage,
          studentId: student._id,
          schoolId: student.school,
          writingId: article._id,
        });
        await cleanupRemovedWritingMedia({
          previousCover,
          nextCover: coverImage,
          studentId: student._id,
          writingId: article._id,
        });

        publishWorkIndicatorsUpdate("student-writing-updated", {
          schoolId: String(student.school),
          studentId: String(student._id),
          status: article.status,
        });

        if (requestedStatus === "SUBMITTED") {
          runAfterResponse(() => notifySchoolMagazineSubmitted({
            article,
            student,
            schoolId: student.school,
            isResubmission: previousStatus === "REJECTED",
          }));
        }

        return NextResponse.json({
          message:
            requestedStatus === "SUBMITTED"
              ? (submissionSource === "MAGAZINE" ? "Sent to the school magazine" : WAITING_FOR_SCHOOL)
              : "Private writing updated",
          article,
        });
      }
    }

    const submittedAt = requestedStatus === "SUBMITTED" ? new Date() : null;
    const article = await SchoolMagazineArticle.create({
      school,
      authorStudent: student._id,
      ...authoredEra,
      title,
      content,
      coverImage,
      tags,
      submissionSource,
      requestedIssue,
      status: requestedStatus,
      showOnSchoolWall: onWall(requestedStatus),
      isMagazinePublished: false,
      isPublished: false,
      submittedAt,
      firstSubmittedAt: submittedAt,
      ...(school ? {} : independentStatus(requestedStatus === "SUBMITTED")),
    });

    await resolveWritingCover({
      coverImage,
      studentId: student._id,
      schoolId: student.school,
      writingId: article._id,
    });

    publishWorkIndicatorsUpdate("student-writing-created", {
      schoolId: school ? String(school) : "",
      studentId: String(student._id),
      status: article.status,
    });

    if (!school && requestedStatus === "SUBMITTED") {
      runAfterResponse(() => Promise.all([notifyAdminsOfWriting({ article, student }), congratulateWriting(article._id)]));
    }
    if (school && requestedStatus === "SUBMITTED") {
      runAfterResponse(() => notifySchoolMagazineSubmitted({
        article,
        student,
        schoolId: student.school,
      }));
    }

    return NextResponse.json(
      {
        message:
          requestedStatus === "SUBMITTED"
            ? (!school ? publicWritingMessage(student) : submissionSource === "MAGAZINE" ? "Sent to the school magazine" : WAITING_FOR_SCHOOL)
            : "Private writing saved",
        article,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof APIError) {
      return NextResponse.json({ message: error.message, code: error.code }, { status: error.status });
    }
    console.error("POST /api/student/writings error:", error);
    return NextResponse.json(
      { message: "Failed to save writing" },
      { status: 500 }
    );
  }
}
