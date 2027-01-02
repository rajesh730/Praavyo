import { diversifyBySchool } from "@/lib/schools/schoolDiversifiedFeed";
import { stripWritingMarkup } from "@/lib/writing/writingMarkup";
import { getAuthoredSchoolName } from "@/lib/writing/writingProvenance";
import { forReaders } from "@/lib/writing/hidePhones";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import "@/models/User";

const FIRST_LINES = 260;

// A student who changed school no longer stands among the news of the old one.
// Writing without a school is on no school wall, and stands here all the same.
export const ON_THE_WALL = { $and: [{ $or: [{ showOnSchoolWall: true }, { school: null }] }] };

const APPROVED = { status: "APPROVED", isDeleted: { $ne: true } };

/**
 * The query for all writing that anyone may read, the same for every page:
 * - with a school: what the school published, whatever the writer's profile;
 * - without a school: what the student posted, if the account is active.
 */
export async function publicWriting() {
  const authors = await SchoolMagazineArticle.distinct("authorStudent", { ...APPROVED, school: null });
  const open = authors.length ? await Student.find({ isDeleted: { $ne: true }, status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES }, _id: { $in: authors } }).select("_id").lean() : [];
  return {
    ...APPROVED,
    $or: [{ isPublished: true, school: { $ne: null } }, { school: null, authorStudent: { $in: open.map(({ _id }) => _id) } }],
  };
}

/** What a card shows of a piece of writing and no more, so a list of them stays light. */
function writingForCard(written) {
  const article = forReaders(written);
  return {
    id: String(article._id),
    title: article.title,
    content: stripWritingMarkup(article.content).replace(/\s+/g, " ").trim().slice(0, FIRST_LINES),
    coverImage: article.coverImage?.url ? { url: String(article.coverImage.url), altText: String(article.coverImage.altText || "") } : null,
    tags: article.tags,
    publishedAt: new Date(article.publishedAt || article.updatedAt || 0).toISOString(),
    authorGrade: article.authorGrade || "",
    authorStudent: { name: article.authorStudent?.name || "Student", grade: article.authorStudent?.grade || "" },
    schoolId: article.school?._id ? String(article.school._id) : "",
    schoolName: article.school ? getAuthoredSchoolName(article, article.school.schoolName) : "",
    // Without a school the writer takes the turn a school would.
    writerId: article.school ? "" : String(article.authorStudent?._id || ""),
  };
}

/** Published writing as cards, the newest first. `authors`: with `authorId`, for a route that takes it off again. */
export async function loadPublicWritings(where = {}, limit = 50, { authors = false } = {}) {
  const articles = await SchoolMagazineArticle.find({ ...(await publicWriting()), ...where })
    .select("title content coverImage tags publishedAt updatedAt authorSchoolNameSnapshot authorGrade authorStudent school")
    .sort({ publishedAt: -1, updatedAt: -1 })
    .limit(limit)
    .populate("authorStudent", "name grade")
    .populate("school", "schoolName")
    .lean();
  return articles.map((article) => ({ ...writingForCard(article), ...(authors && { authorId: String(article.authorStudent?._id || "") }) }));
}

/** Magazines, then writing, `all` cards at most. A magazine keeps its place however much newer writing there is. */
export function magazinesFirst(issues, writings, { magazines, all }) {
  const shown = takingTurns(issues, magazines);
  return [...shown, ...takingTurns(writings, all - shown.length)];
}

/** The newest cards, the schools (and the writers without one) taking turns, so that one of them does not fill a list. */
export const takingTurns = (cards, limit) =>
  diversifyBySchool(cards, { limit, getSchoolKey: ({ schoolId, schoolName, writerId }) => schoolId || schoolName || writerId, getTime: ({ shownAt, publishedAt }) => shownAt || publishedAt });
