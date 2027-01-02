import { NextResponse } from "next/server";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import { ON_THE_WALL, loadPublicWritings } from "@/lib/public/publicWritings";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { TOPIC_LINE, topicLine } from "@/lib/khoj/topicRules";
import "@/models/KhojTopic";
import { requireApiSession } from "@/lib/auth/authz";
import { likesOfMany, sharedOnWall } from "@/lib/writing/social";
import { readersNow } from "@/lib/writing/readers";
import { followedFirst, writersFor } from "@/lib/writing/writers";
import { forReaders } from "@/lib/writing/hidePhones";
import { getAuthoredSchoolName, serializeAuthoredEra } from "@/lib/writing/writingProvenance";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";

function studentLookup(session) {
  return {
    ...buildEventStudentLookupForSession(session),
  };
}

/** Likes and shares that do not load never take the Wall with them. */
const quiet = (instead) => (error) => {
  console.error("[school-wall] social:", error.message);
  return instead;
};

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
    const reader = { role: "STUDENT", id: String(student._id) };
    if (!student.school) {
      const items = await loadPublicWritings(ON_THE_WALL, 100, { authors: true });
      const likes = await likesOfMany(items.map(({ id }) => ({ _id: id })), reader).catch(quiet(new Map()));
      const writers = await writersFor(session, items.map(({ authorId }) => authorId)).catch(quiet(new Map()));
      const cards = items.map(({ writerId, authorId, ...item }) => ({ ...item, writer: writers.get(authorId), social: { ...likes.get(item.id), everyone: true, own: writerId === reader.id } }));
      return NextResponse.json({ items: followedFirst(cards) });
    }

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

    // What classmates shared stands on top again, also from other schools.
    const { shares, fromOthers } = await sharedOnWall(student.school, articles.map(({ _id }) => _id)).catch(quiet({ shares: new Map(), fromOthers: [] }));
    const sharedAt = ({ _id }) => shares.get(String(_id))?.at;
    const time = (article) => new Date(sharedAt(article) || article.submittedAt || article.updatedAt || 0).getTime();
    const wall = [...articles, ...fromOthers].sort((a, b) => time(b) - time(a));
    const likes = await likesOfMany(wall, reader).catch(quiet(new Map()));

    return NextResponse.json({
      items: wall.map(forReaders).map((article) => ({
        id: String(article._id),
        title: article.title,
        content: article.content,
        coverImage: article.coverImage || null,
        tags: article.tags || [],
        topic: topicLine(article, student.school),
        publishedAt:
          article.publishedAt || article.submittedAt || article.updatedAt,
        ...serializeAuthoredEra(article),
        ...(article.school?._id && { schoolName: getAuthoredSchoolName(article, article.school.schoolName) }),
        sharedBy: shares.get(String(article._id))?.by || "",
        social: {
          ...likes.get(String(article._id)),
          everyone: !article.school || readersNow(article) === "EVERYONE",
          canShareOnWall: true,
          own: String(article.authorStudent?._id || "") === reader.id,
        },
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
