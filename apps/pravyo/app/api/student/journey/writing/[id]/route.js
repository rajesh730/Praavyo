import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { serializeAuthoredEra } from "@/lib/writing/writingProvenance";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";

export const dynamic = "force-dynamic";

/**
 * GET — one piece of the student's OWN published writing, from any school, for
 * the reader under My Journey. Unlike /api/student/magazine/[id] it never
 * shows other students' work and needs no current school, so a student who
 * left (lifelong mode) can still read what they wrote.
 */
export const GET = defineRoute(
  { roles: ["STUDENT"], errorMessage: "Failed to load your writing" },
  async ({ session, params }) => {
    const { id } = params;
    if (!mongoose.Types.ObjectId.isValid(id)) throw new APIError("Writing not found", 404, "NOT_FOUND");

    const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
      .select("_id name grade rollNumber")
      .lean();
    if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");

    const article = await SchoolMagazineArticle.findOne({
      _id: id,
      authorStudent: student._id,
      isDeleted: { $ne: true },
      $or: [{ isPublished: true }, { status: "APPROVED" }, { isMagazinePublished: true }],
    }).lean();
    if (!article) throw new APIError("Writing not found", 404, "NOT_FOUND");

    const author = { id: String(student._id), name: student.name, grade: student.grade, rollNumber: student.rollNumber };
    return Response.json({
      article: {
        id: String(article._id),
        title: article.title,
        content: article.content,
        images: article.images || [],
        coverImage: article.coverImage || null,
        tags: article.tags || [],
        category: article.category,
        publishedAt: article.publishedAt,
        ...serializeAuthoredEra(article),
        // The magazine issue page belongs to the school; the reader goes back
        // to My Journey instead.
        magazineIssue: null,
        authorStudent: author,
      },
      relatedArticles: [],
      student: author,
    });
  }
);
