import { serializeMagazineIssue } from "@/lib/writing/magazineIssues";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import "@/models/User";

const iso = (value) => (value ? new Date(value).toISOString() : null);

/** The magazines schools show to everyone, as cards, the newest first. One without writing is left out. */
export async function loadPublicMagazines(where = {}, limit = 20) {
  const issues = await MagazineIssue.find({ status: "PUBLISHED", showOnHome: true, ...where })
    .select("title titleEdited month year weekNumber weekStart publishedAt homeShownAt createdAt status school")
    .sort({ homeShownAt: -1, publishedAt: -1, weekStart: -1, createdAt: -1 })
    .limit(limit)
    .populate("school", "schoolName")
    .lean();
  if (issues.length === 0) return [];

  const articles = await SchoolMagazineArticle.find({
    magazineIssue: { $in: issues.map(({ _id }) => _id) },
    isMagazinePublished: true,
    isDeleted: { $ne: true },
  })
    .select("magazineIssue coverImage")
    .sort({ magazinePublishedAt: 1, updatedAt: 1 })
    .lean();

  return issues.map((issue) => {
    const id = String(issue._id);
    const inside = articles.filter(({ magazineIssue }) => String(magazineIssue) === id);
    const cover = inside.find(({ coverImage }) => coverImage?.url)?.coverImage;
    const { title, monthLabel } = serializeMagazineIssue(issue);
    return {
      id, title, monthLabel,
      isMagazine: true,
      publishedAt: iso(issue.publishedAt || issue.weekStart),
      shownAt: iso(issue.homeShownAt || issue.publishedAt || issue.weekStart),
      articleCount: inside.length,
      coverArticle: cover ? { coverImage: { url: String(cover.url), altText: String(cover.altText || "") } } : null,
      schoolId: String(issue.school?._id || issue.school || ""),
      schoolName: issue.school?.schoolName || "",
    };
  }).filter(({ articleCount }) => articleCount > 0);
}
