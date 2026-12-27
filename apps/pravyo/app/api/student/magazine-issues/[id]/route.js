import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import { GET as readPublicMagazine } from "@/app/api/public/magazines/[id]/route";
import Student from "@/models/Student";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { serializeMagazineIssue } from "@/lib/writing/magazineIssues";
import { serializeAuthoredEra } from "@/lib/writing/writingProvenance";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";

function buildStudentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

function serializeArticle(article) {
  return {
    id: String(article._id),
    title: article.title,
    content: article.content,
    coverImage: article.coverImage || null,
    tags: article.tags || [],
    publishedAt: article.publishedAt || article.updatedAt,
    ...serializeAuthoredEra(article),
    authorStudent: article.authorStudent
      ? {
          id: String(article.authorStudent._id),
          name: article.authorStudent.name,
          grade: article.authorStudent.grade,
          rollNumber: article.authorStudent.rollNumber,
        }
      : null,
  };
}

export async function GET(_request, props) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "STUDENT") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const params = await props.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json(
        { message: "Magazine not found" },
        { status: 404 }
      );
    }

    await connectDB();

    const student = await Student.findOne(buildStudentLookup(session))
      .select("_id school name grade rollNumber")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    if (!student.school) return readPublicMagazine(_request, props);

    const issue = await MagazineIssue.findOne({
      _id: params.id,
      school: student.school,
      status: "PUBLISHED",
    }).lean();

    if (!issue) {
      return NextResponse.json(
        { message: "Magazine not found" },
        { status: 404 }
      );
    }

    const articles = await SchoolMagazineArticle.find({
      school: student.school,
      magazineIssue: issue._id,
      isMagazinePublished: true,
      isDeleted: { $ne: true },
    })
      .populate("authorStudent", "name grade rollNumber")
      .sort({ magazinePublishedAt: 1, publishedAt: 1, updatedAt: 1 })
      .lean();

    if (articles.length === 0) {
      return NextResponse.json(
        { message: "This magazine has no published writing yet" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      issue: serializeMagazineIssue(issue),
      articles: articles.map(serializeArticle),
      student: {
        id: String(student._id),
        name: student.name,
        grade: student.grade,
        rollNumber: student.rollNumber,
      },
    });
  } catch (error) {
    console.error("GET /api/student/magazine-issues/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to load magazine" },
      { status: 500 }
    );
  }
}
