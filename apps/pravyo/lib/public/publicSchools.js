import { unstable_cache } from "next/cache";
import { getActiveCertificateFilter, ONLY_PRIZES } from "@/lib/events/certificates";
import connectDB from "@/lib/infrastructure/db";
import { placeOf, shortPlace } from "@/lib/location/schoolPlace";
import { getActiveSchoolPromotions } from "@/lib/schools/schoolPromotions";
import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import User from "@/models/User";

const DAY = 86400000;
const RECENT_DAYS = 45;
const metric = (profile, key) => Number(profile.highlightMetrics?.[key] || 0);

/** Schools whose students do the most, lately above all, stand first; a promoted school stands above them. */
function weightOf({ profile, students, posts, prizes, promotion }) {
  const promoted = !promotion ? 0 : promotion.priority === "PREMIUM" ? 850 : 650;
  const daysAgo = posts?.lastPublicAt ? Math.max(0, (Date.now() - new Date(posts.lastPublicAt).getTime()) / DAY) : 90;
  return promoted
    + Math.min(posts?.count || 0, 40) * 18
    + Math.min(posts?.recent || 0, 12) * 28
    + Math.max(0, 90 - daysAgo) * 2
    + metric(profile, "eventsHosted") * 12
    + metric(profile, "eventsParticipated") * 8
    + prizes * 16
    + Math.min(students, 500);
}

/** Every school with a public page, in the order a visitor sees them. */
export async function loadPublicSchools() {
  await connectDB();
  const [schools, promotions] = await Promise.all([
    User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } })
      .select("schoolName schoolLocation province district municipality createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    getActiveSchoolPromotions("SCHOOLS_SPOTLIGHT", 4, { trackImpression: false }),
  ]);
  const ids = schools.map(({ _id }) => _id);
  const recentSince = new Date(Date.now() - RECENT_DAYS * DAY);
  // The prizes a school's own page shows: from Praavyo's events with open results.
  const openEvents = await Event.distinct("_id", { eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true });
  const [profiles, students, prizes, posts] = await Promise.all([
    SchoolShowcaseProfile.find({ school: { $in: ids }, visibility: "PUBLIC" }).select("school tagline summary logoUrl coverImageUrl highlightMetrics").lean(),
    Student.aggregate([
      { $match: { school: { $in: ids }, isDeleted: { $ne: true }, status: { $in: ["ACTIVE", "ALUMNI"] } } },
      { $group: { _id: "$school", count: { $sum: 1 } } },
    ]),
    Achievement.aggregate([
      { $match: { school: { $in: ids }, isPublic: true, event: { $in: openEvents }, ...ONLY_PRIZES, ...getActiveCertificateFilter() } },
      { $group: { _id: "$school", count: { $sum: 1 } } },
    ]),
    SchoolMagazineArticle.aggregate([
      {
        $match: {
          school: { $in: ids },
          isDeleted: { $ne: true },
          $or: [
            { status: { $in: ["SUBMITTED", "APPROVED"] }, showOnSchoolWall: { $ne: false } },
            { isMagazinePublished: true },
            { isGlobalWallPublished: true },
          ],
        },
      },
      { $addFields: { publicDate: { $ifNull: ["$publishedAt", { $ifNull: ["$magazinePublishedAt", "$updatedAt"] }] } } },
      { $group: { _id: "$school", count: { $sum: 1 }, recent: { $sum: { $cond: [{ $gte: ["$publicDate", recentSince] }, 1, 0] } }, lastPublicAt: { $max: "$publicDate" } } },
    ]),
  ]);

  const bySchool = (rows, key = "_id") => new Map(rows.map((row) => [String(row[key]), row]));
  const profileOf = bySchool(profiles, "school");
  const studentsOf = bySchool(students);
  const prizesOf = bySchool(prizes);
  const postsOf = bySchool(posts);
  const promotionOf = new Map(promotions.map((promotion) => [String(promotion.school?.id || ""), promotion]));

  return schools
    .filter(({ _id }) => profileOf.has(String(_id)))
    .map((school) => {
      const id = String(school._id);
      const profile = profileOf.get(id);
      const promotion = promotionOf.get(id);
      const { province, district } = placeOf(school);
      const studentCount = studentsOf.get(id)?.count || 0;
      const awardCount = prizesOf.get(id)?.count || 0;
      return {
        weight: weightOf({ profile, students: studentCount, posts: postsOf.get(id), prizes: awardCount, promotion }),
        school: {
          id,
          name: school.schoolName || "School",
          place: shortPlace(school),
          province,
          district,
          logoUrl: profile.logoUrl || profile.coverImageUrl || "",
          about: profile.summary || profile.tagline || "",
          studentCount,
          awardCount,
          featured: Boolean(promotion),
          href: promotion?.href || `/schools/${id}`,
        },
      };
    })
    .sort((a, b) => b.weight - a.weight)
    .map(({ school }) => school);
}

export const getPublicSchools = unstable_cache(loadPublicSchools, ["public-schools-directory-v3"], {
  revalidate: 60,
  tags: ["public-schools-directory"],
});
