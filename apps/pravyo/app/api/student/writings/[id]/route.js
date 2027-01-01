import { NextResponse } from "next/server";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import mongoose from "mongoose";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import MagazineIssue from "@/models/MagazineIssue";
import { publishWorkIndicatorsUpdate } from "@/lib/notifications/workIndicatorRealtime";
import { notifySchoolMagazineSubmitted } from "@/lib/notifications/magazineNotifications";
import { normalizeSubmissionSource } from "@pravyo/core/writingSource";
import { findOpenMagazineIssue } from "@/lib/writing/magazineIssues";
import { requireApiSession } from "@/lib/auth/authz";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { schoolReadsFirst, sharedWith, wantedFrom } from "@/lib/writing/readers";
import { newComment } from "@/lib/writing/schoolReview";
import { notifySchoolWallShown } from "@/lib/notifications/schoolWallNotifications";
import {
  WAITING_FOR_SCHOOL,
  applyTransferredOutAction,
  changeReaders,
  resetReviewStateIfFullyWithdrawn,
} from "@/lib/writing/studentWritings";
import {
  cleanupRemovedWritingMedia,
  resolveWritingCover,
} from "@/lib/writing/writingMedia";
import { normalizeWritingTags } from "@/lib/writing/writingTags";
import { changeOwnWriting, isIndependentWriting } from "@/lib/writing/independentWriting";
import { notifyAdminsOfWriting } from "@/lib/notifications/adminNotifications";
import { congratulateWriting } from "@/lib/notifications/pointNotifications";
import { givesPoint } from "@/lib/points/points";
import { APIError } from "@/lib/infrastructure/apiResponse";

export async function PATCH(request, props) {
  try {
    const { session, error } = await requireApiSession(["STUDENT"]);
    if (error) return error;

    await connectDB();

    const student = await Student.findOne(buildEventStudentLookupForSession(session))
      .select("_id school name grade publicProfile.visibility")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    const params = await props.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json(
        { message: "Invalid writing id" },
        { status: 400 }
      );
    }

    // Match by author only — her writing follows her across schools, so she keeps
    // full control of pieces written at a school she has since left.
    const article = await SchoolMagazineArticle.findOne({
      _id: params.id,
      authorStudent: student._id,
      isDeleted: { $ne: true },
    });

    if (!article) {
      return NextResponse.json(
        { message: "Writing not found" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const action = String(body.action || "").toUpperCase();
    const hadPoint = givesPoint(article);
    const congratulateIfNew = () => {
      if (givesPoint(article) && !hadPoint) runAfterResponse(() => congratulateWriting(article._id));
    };

    // Written without a school. Checked before the "left that school" rule
    // below: no school is not an earlier school.
    if (isIndependentWriting(article)) {
      const outcome = await changeOwnWriting({ article, student, body });
      publishWorkIndicatorsUpdate("student-writing-updated", { studentId: String(student._id), status: article.status });
      // Once a school has connected the student, Super Admin has no page for them.
      if (article.status === "APPROVED" && !student.school) runAfterResponse(() => notifyAdminsOfWriting({ article, student }));
      congratulateIfNew();
      return NextResponse.json(outcome);
    }

    // Piece written at a school she has left: it's now a portfolio-owned item.
    // She edits/hides/shows it directly with no school re-review (there is no
    // school to moderate it anymore); it never re-attaches to a school wall.
    const isTransferredOut =
      String(article.school || "") !== String(student.school || "");

    if (isTransferredOut) {
      const outcome = await applyTransferredOutAction({ article, action, body });
      if (outcome.error) {
        return NextResponse.json(
          { message: outcome.error },
          { status: outcome.status }
        );
      }
      congratulateIfNew();
      return NextResponse.json({ message: outcome.message, article: outcome.article });
    }

    if (action === "MAKE_PRIVATE") {
      const previousMagazineIssue = article.magazineIssue;

      article.status = "DRAFT";
      article.showOnSchoolWall = false;
      article.isMagazinePublished = false;
      article.isPublished = false;
      article.isFeatured = false;
      article.isGlobalWallPublished = false;
      article.publicationScope = "SCHOOL_ONLY";
      article.magazineIssue = null;
      article.magazineIssueAssignedAt = null;
      article.magazinePublishedAt = null;
      article.publishedAt = null;
      article.reviewedAt = null;
      article.reviewedBy = null;
      article.reviewNote = "";

      await article.save();

      if (previousMagazineIssue) {
        await MagazineIssue.updateOne(
          { _id: previousMagazineIssue, school: student.school },
          { $pull: { articles: article._id } }
        );
      }

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      return NextResponse.json({
        message: "Writing made private",
        article,
      });
    }

    if (action === "WITHDRAW_SCHOOL_WALL") {
      article.showOnSchoolWall = false;
      resetReviewStateIfFullyWithdrawn(article);
      await article.save();

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      return NextResponse.json({
        message: "Writing withdrawn from school wall",
        article,
      });
    }

    if (action === "WITHDRAW_HOMEPAGE") {
      article.isPublished = false;
      article.isFeatured = false;
      article.publishedAt = null;
      article.homeShownAt = null;
      resetReviewStateIfFullyWithdrawn(article);
      await article.save();

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      return NextResponse.json({
        message: "Writing withdrawn from homepage",
        article,
      });
    }

    if (action === "WITHDRAW_GLOBAL_WALL") {
      article.isGlobalWallPublished = false;
      resetReviewStateIfFullyWithdrawn(article);
      await article.save();

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      return NextResponse.json({
        message: "Writing withdrawn from global wall",
        article,
      });
    }

    if (action === "WITHDRAW_MAGAZINE") {
      const previousMagazineIssue = article.magazineIssue;
      article.isMagazinePublished = false;
      article.magazineIssue = null;
      article.magazineIssueAssignedAt = null;
      article.magazinePublishedAt = null;
      resetReviewStateIfFullyWithdrawn(article);
      await article.save();

      if (previousMagazineIssue) {
        await MagazineIssue.updateOne(
          { _id: previousMagazineIssue, school: student.school },
          { $pull: { articles: article._id } }
        );
      }

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      return NextResponse.json({
        message: "Writing withdrawn from school magazine",
        article,
      });
    }

    if (action === "RELEASE_SCHOOL_WALL") {
      const previousStatus = article.status;
      const submittedAt = new Date();

      article.status =
        previousStatus === "APPROVED" || previousStatus === "SUBMITTED"
          ? previousStatus
          : "SUBMITTED";
      // Sends it back to the school, but never switches the wall on: only the
      // school or the grade's class teacher does that (owner, 2026-11-22).

      if (article.status === "SUBMITTED") {
        article.firstSubmittedAt =
          article.firstSubmittedAt || article.submittedAt || submittedAt;
        article.submittedAt = submittedAt;
        if (previousStatus === "REJECTED") {
          article.lastResubmittedAt = submittedAt;
          article.revisionCount = Number(article.revisionCount || 0) + 1;
        }
        article.reviewedAt = null;
        article.reviewedBy = null;
      }

      await article.save();

      publishWorkIndicatorsUpdate("student-writing-updated", {
        schoolId: String(student.school),
        studentId: String(student._id),
        status: article.status,
      });

      if (article.status === "SUBMITTED") {
        runAfterResponse(() => notifySchoolMagazineSubmitted({
          article,
          student,
          schoolId: student.school,
          isResubmission: previousStatus === "REJECTED",
        }));
      }

      return NextResponse.json({
        message: WAITING_FOR_SCHOOL,
        article,
      });
    }

    const direct = !schoolReadsFirst(student.grade);
    const told = changeReaders(article, action, direct);
    if (told) {
      await article.save();
      publishWorkIndicatorsUpdate("student-writing-updated", { schoolId: String(student.school), studentId: String(student._id), status: article.status });
      if (article.status === "SUBMITTED") runAfterResponse(() => notifySchoolMagazineSubmitted({ article, student, schoolId: student.school }));
      return NextResponse.json({ message: told, article });
    }

    // What the school published stays as the school read it. Who shares
    // without asking may also change it without asking.
    if (article.isMagazinePublished || (!direct && (article.isPublished || article.isGlobalWallPublished))) {
      return NextResponse.json(
        {
          message: "Make this writing private before editing published work",
        },
        { status: 400 }
      );
    }

    const nextTitle = String(body.title || "").trim();
    const nextContent = String(body.content || "").trim();
    const nextSource = normalizeSubmissionSource(body.submissionSource || article.submissionSource);
    const nextIssue =
      nextSource === "MAGAZINE"
        ? (await findOpenMagazineIssue(article.school, body.requestedIssue ?? article.requestedIssue))?._id || null
        : null;
    const nextTags = normalizeWritingTags(body.tags);
    const submits = String(body.status || "").toUpperCase() === "SUBMITTED";
    // Saving half-finished changes keeps the school's comment and the turn.
    const requestedStatus = submits ? "SUBMITTED" : article.status === "REJECTED" ? "REJECTED" : "DRAFT";
    const shared = submits && direct && nextSource !== "MAGAZINE";
    const answer = submits ? newComment(session, body.answer) : null;
    if (nextSource === "MAGAZINE" && requestedStatus === "SUBMITTED" && !nextIssue) {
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
        schoolId: article.school,
        writingId: article._id,
      });
    } catch (mediaError) {
      return NextResponse.json({ message: mediaError.message }, { status: 400 });
    }

    if (!nextTitle || !nextContent) {
      return NextResponse.json(
        { message: "Title and content are required" },
        { status: 400 }
      );
    }

    const previousStatus = article.status;
    const previousCover = article.coverImage || null;

    article.title = nextTitle;
    article.content = nextContent;
    article.submissionSource = nextSource;
    article.requestedIssue = nextIssue;
    article.coverImage = coverImage;
    article.tags = nextTags;
    article.status = requestedStatus;
    // A posted or re-posted piece starts OFF the school wall until the school
    // or the grade's class teacher turns it on. Magazine pieces never go on it.
    article.showOnSchoolWall = false;
    article.isMagazinePublished = false;
    article.isPublished = false;
    article.magazinePublishedAt = null;
    article.publishedAt = null;
    article.reviewNote = requestedStatus === "SUBMITTED" ? "" : article.reviewNote;
    if (body.readers !== undefined) article.wantedReaders = nextSource === "MAGAZINE" ? "" : wantedFrom(body.readers);

    if (requestedStatus === "SUBMITTED") {
      const submittedAt = new Date();
      article.firstSubmittedAt = article.firstSubmittedAt || article.submittedAt || submittedAt;
      article.submittedAt = submittedAt;
      if (previousStatus === "REJECTED") {
        article.lastResubmittedAt = submittedAt;
        article.revisionCount = Number(article.revisionCount || 0) + 1;
      }
      article.reviewedAt = null;
      article.reviewedBy = null;
      // A new version for the school to read, in the student's own words.
      article.schoolReadAt = null;
      article.beforeSchoolEdit = null;
      if (shared) article.set(sharedWith(article.wantedReaders || "SCHOOL"));
    } else if (article.status !== "REJECTED") {
      article.submittedAt = article.submittedAt || null;
    }

    await article.save();
    if (answer) await SchoolMagazineArticle.updateOne({ _id: article._id }, { $push: { comments: answer } }, { timestamps: false });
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
        isShared: shared,
      }));
    }
    if (shared) runAfterResponse(() => notifySchoolWallShown({ articleId: article._id, schoolId: student.school, actor: { role: "STUDENT", id: student._id } }));
    congratulateIfNew();

    return NextResponse.json({
      message: shared
        ? "Shared"
        : requestedStatus === "SUBMITTED"
          ? (nextSource === "MAGAZINE" ? "Sent to the school magazine" : WAITING_FOR_SCHOOL)
          : requestedStatus === "REJECTED" ? "Saved. Send it back to your school when it is ready." : "Saved. Only you can read it.",
      article,
    });
  } catch (error) {
    if (error instanceof APIError) {
      return NextResponse.json({ message: error.message, code: error.code }, { status: error.status });
    }
    console.error("PATCH /api/student/writings/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to update writing" },
      { status: 500 }
    );
  }
}

export async function DELETE(request, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const student = await Student.findOne(buildEventStudentLookupForSession(session))
      .select("_id school")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    const params = await props.params;
    // Author-only match: she can delete her own writing from any school she
    // attended, including ones she has transferred away from.
    const article = await SchoolMagazineArticle.findOne({
      _id: params.id,
      authorStudent: student._id,
      isDeleted: { $ne: true },
    });

    if (!article) {
      return NextResponse.json(
        { message: "Writing not found" },
        { status: 404 }
      );
    }

    const previousMagazineIssue = article.magazineIssue;

    article.isDeleted = true;
    article.deletedAt = new Date();
    article.deletedBy = student._id;
    article.showOnSchoolWall = false;
    article.isPublished = false;
    article.isFeatured = false;
    article.isMagazinePublished = false;
    article.isGlobalWallPublished = false;
    article.publishedAt = null;
    article.magazinePublishedAt = null;
    article.magazineIssue = null;
    article.magazineIssueAssignedAt = null;
    article.homeShownAt = null;
    await article.save();

    await cleanupRemovedWritingMedia({
      previousCover: article.coverImage || null,
      nextCover: null,
      studentId: student._id,
      writingId: article._id,
    });

    if (previousMagazineIssue) {
      await MagazineIssue.updateOne(
        { _id: previousMagazineIssue, school: article.school },
        { $pull: { articles: article._id } }
      );
    }

    publishWorkIndicatorsUpdate("student-writing-deleted", {
      schoolId: String(student.school || ""),
      studentId: String(student._id),
    });

    return NextResponse.json({ message: "Writing deleted" });
  } catch (error) {
    console.error("DELETE /api/student/writings/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to delete writing" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      {
        message:
          "This action was removed. Students can edit private or school wall writing directly.",
      },
      { status: 410 }
    );
  } catch (error) {
    console.error("POST /api/student/writings/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to update writing" },
      { status: 500 }
    );
  }
}
