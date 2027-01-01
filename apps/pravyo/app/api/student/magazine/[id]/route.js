import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { TOPIC_LINE, topicLine } from "@/lib/khoj/topicRules";
import "@/models/KhojTopic";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import { publicWriting } from "@/lib/public/publicWritings";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import MagazineIssue from "@/models/MagazineIssue";
import { serializeMagazineIssue } from "@/lib/writing/magazineIssues";
import { forReaders } from "@/lib/writing/hidePhones";
import { serializeAuthoredEra } from "@/lib/writing/writingProvenance";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";

function buildStudentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

const ON_SCHOOL_SCREENS = [
  { isMagazinePublished: true },
  { status: { $in: ["SUBMITTED", "APPROVED"] }, showOnSchoolWall: { $ne: false } },
];

/** What this student may read of others: their school's wall and magazine, or without a school what is public. */
async function readable(student) {
  if (student.school) return { school: student.school, $or: ON_SCHOOL_SCREENS };
  const openIssues = await MagazineIssue.distinct("_id", { status: "PUBLISHED", showOnHome: true });
  return { $or: [await publicWriting(), { isMagazinePublished: true, magazineIssue: { $in: openIssues } }] };
}

function serializeArticle(written, school = null) {
  const article = forReaders(written);
  return {
    id: String(article._id),
    title: article.title,
    content: article.content,
    coverImage: article.coverImage || null,
    tags: article.tags || [],
    topic: topicLine(article, school),
    publishedAt: article.publishedAt,
    ...serializeAuthoredEra(article),
    magazineIssue: serializeMagazineIssue(article.magazineIssue),
    authorStudent: article.authorStudent
      ? {
          id: String(article.authorStudent._id),
          name: article.authorStudent.name,
          grade: article.authorStudent.grade,
          // Only read for a classmate: a roll number is never shown to another school.
          rollNumber: school && String(article.school) === String(school) ? article.authorStudent.rollNumber : undefined,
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

    const params = await props.params;
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      return NextResponse.json(
        { message: "Magazine article not found" },
        { status: 404 }
      );
    }

    const others = await readable(student);
    // What the student's school shares, or the student's OWN published
    // writing from any school (My Journey lists writing from earlier schools,
    // and signed-in students read it here, not on the public site).
    const article = await SchoolMagazineArticle.findOne({
      _id: params.id,
      isDeleted: { $ne: true },
      $or: [
        others,
        // Research by other schools that is for everyone: Khoj opens it here.
        ...(student.school ? [await publicWriting()] : []),
        {
          authorStudent: student._id,
          $or: [{ isPublished: true }, { status: "APPROVED" }, { isMagazinePublished: true }],
        },
      ],
    })
      .populate("authorStudent", student.school ? "name grade rollNumber" : "name grade")
      .populate("magazineIssue")
      .populate(TOPIC_LINE)
      .lean();

    if (!article) {
      return NextResponse.json(
        { message: "Magazine article not found" },
        { status: 404 }
      );
    }

    const relatedArticles = await SchoolMagazineArticle.find({
      _id: { $ne: article._id },
      ...others,
      isDeleted: { $ne: true },
    })
      .populate("authorStudent", student.school ? "name grade rollNumber" : "name grade")
      .populate("magazineIssue")
      .sort({ publishedAt: -1, updatedAt: -1 })
      .limit(3)
      .lean();

    return NextResponse.json({
      article: serializeArticle(article, student.school),
      relatedArticles: relatedArticles.map((related) => serializeArticle(related, student.school)),
      student: {
        id: String(student._id),
        name: student.name,
        grade: student.grade,
        rollNumber: student.rollNumber,
      },
    });
  } catch (error) {
    console.error("GET /api/student/magazine/[id] error:", error);
    return NextResponse.json(
      { message: "Failed to load magazine article" },
      { status: 500 }
    );
  }
}
