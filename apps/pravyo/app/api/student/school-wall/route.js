import { NextResponse } from "next/server";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import { ON_THE_WALL, loadPublicWritings } from "@/lib/public/publicWritings";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { TOPIC_LINE, topicLine } from "@/lib/khoj/topicRules";
import "@/models/KhojTopic";
import { requireApiSession } from "@/lib/auth/authz";
import { forReaders } from "@/lib/writing/hidePhones";
import { serializeAuthoredEra } from "@/lib/writing/writingProvenance";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";

function studentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

export async function GET() {
  try {
    const { session, error } = await requireApiSession(["STUDENT"]);
    if (error) return error;

    await connectDB();
    const student = await Student.findOne(studentLookup(session))
      .select("_id school name grade rollNumber")
      .lean();

    if (!student) {
      return NextResponse.json(
        { message: "Student profile not found" },
        { status: 404 }
      );
    }

    // Without a school: what every school and student shows to everyone.
    if (!student.school) return NextResponse.json({ items: await loadPublicWritings(ON_THE_WALL, 100) });

    const articles = await SchoolMagazineArticle.find({
      school: student.school,
      status: { $in: ["SUBMITTED", "APPROVED"] },
      showOnSchoolWall: { $ne: false },
      isDeleted: { $ne: true },
    })
      .populate("authorStudent", "name grade")
      .populate(TOPIC_LINE)
      .sort({ submittedAt: -1, updatedAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({
      items: articles.map(forReaders).map((article) => ({
        id: String(article._id),
        title: article.title,
        content: article.content,
        coverImage: article.coverImage || null,
        tags: article.tags || [],
        topic: topicLine(article, student.school),
        publishedAt:
          article.publishedAt || article.submittedAt || article.updatedAt,
        ...serializeAuthoredEra(article),
        authorStudent: article.authorStudent
          ? {
              id: String(article.authorStudent._id),
              name: article.authorStudent.name,
              grade: article.authorStudent.grade,
            }
          : null,
      })),
      student: {
        id: String(student._id),
        name: student.name,
        grade: student.grade,
        rollNumber: student.rollNumber,
      },
    });
  } catch (error) {
    console.error("GET /api/student/school-wall error:", error);
    return NextResponse.json(
      { message: "Failed to load school wall" },
      { status: 500 }
    );
  }
}
