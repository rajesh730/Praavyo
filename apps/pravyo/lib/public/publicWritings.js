import { diversifyBySchool } from "@/lib/schools/schoolDiversifiedFeed";
import { stripWritingMarkup } from "@/lib/writing/writingMarkup";
import { getAuthoredSchoolName } from "@/lib/writing/writingProvenance";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import "@/models/Student";
import "@/models/User";

const FIRST_LINES = 260;

/** The writing a school published for everyone. */
export const PUBLIC_WRITING = { status: "APPROVED", isPublished: true, isDeleted: { $ne: true } };

/** What a card shows of a piece of writing and no more, so a list of them stays light. */
function writingForCard(article) {
  return {
    id: String(article._id),
    title: article.title,
    content: stripWritingMarkup(article.content).replace(/\s+/g, " ").trim().slice(0, FIRST_LINES),
    coverImage: article.coverImage?.url ? { url: String(article.coverImage.url), altText: String(article.coverImage.altText || "") } : null,
    tags: (article.tags || []).map(String),
    publishedAt: new Date(article.publishedAt || article.updatedAt || 0).toISOString(),
    authorGrade: article.authorGrade || "",
    authorStudent: { name: article.authorStudent?.name || "Student", grade: article.authorStudent?.grade || "" },
    schoolId: article.school?._id ? String(article.school._id) : "",
    schoolName: getAuthoredSchoolName(article, article.school?.schoolName),
  };
}

/** Published writing as cards, the newest first. */
export async function loadPublicWritings(where = {}, limit = 50) {
  const articles = await SchoolMagazineArticle.find({ ...PUBLIC_WRITING, ...where })
    .select("title content coverImage tags publishedAt updatedAt authorSchoolNameSnapshot authorGrade authorStudent school")
    .sort({ publishedAt: -1, updatedAt: -1 })
    .limit(limit)
    .populate("authorStudent", "name grade")
    .populate("school", "schoolName")
    .lean();
  return articles.map(writingForCard);
}

/** Magazines, then writing, `all` cards at most. A magazine keeps its place however much newer writing there is. */
export function magazinesFirst(issues, writings, { magazines, all }) {
  const shown = takingTurns(issues, magazines);
  return [...shown, ...takingTurns(writings, all - shown.length)];
}

/** The newest cards, the schools taking turns, so that one busy school does not fill a list. */
export const takingTurns = (cards, limit) =>
  diversifyBySchool(cards, { limit, getSchoolKey: ({ schoolId, schoolName }) => schoolId || schoolName, getTime: ({ shownAt, publishedAt }) => shownAt || publishedAt });
