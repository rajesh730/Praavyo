import { unstable_cache } from "next/cache";
import { getActiveCertificateFilter, ONLY_PRIZES } from "@/lib/events/certificates";
import connectDB from "@/lib/infrastructure/db";
import { placeOf, shortPlace } from "@/lib/location/schoolPlace";
import { inScoreOrder } from "@/lib/schools/schoolScore";
import { loadSchoolScores } from "@/lib/schools/schoolScoreFacts";
import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import User from "@/models/User";

/** Every school with a public page, the one with most points first (lib/schools/schoolScore.js). */
export async function loadPublicSchools() {
  await connectDB();
  const schools = await User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } })
    .select("schoolName schoolLocation province district municipality createdAt")
    .sort({ createdAt: -1 })
    .lean();
  const ids = schools.map(({ _id }) => _id);
  // The prizes a school's own page shows: from Praavyo's events with open results.
  const openEvents = await Event.distinct("_id", { eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true });
  const [profiles, students, prizes] = await Promise.all([
    SchoolShowcaseProfile.find({ school: { $in: ids }, visibility: "PUBLIC" }).select("school tagline summary logoUrl coverImageUrl hiddenFromHome").lean(),
    Student.aggregate([
      { $match: { school: { $in: ids }, isDeleted: { $ne: true }, status: { $in: ["ACTIVE", "ALUMNI"] } } },
      { $group: { _id: "$school", count: { $sum: 1 } } },
    ]),
    Achievement.aggregate([
      { $match: { school: { $in: ids }, isPublic: true, event: { $in: openEvents }, ...ONLY_PRIZES, ...getActiveCertificateFilter() } },
      { $group: { _id: "$school", count: { $sum: 1 } } },
    ]),
  ]);

  const bySchool = (rows, key = "_id") => new Map(rows.map((row) => [String(row[key]), row]));
  const profileOf = bySchool(profiles, "school");
  const studentsOf = bySchool(students);
  const prizesOf = bySchool(prizes);
  const listed = schools.filter(({ _id }) => profileOf.has(String(_id)));
  const scores = await loadSchoolScores(listed.map(({ _id }) => _id));

  return inScoreOrder(listed.map((school) => {
    const id = String(school._id);
    const profile = profileOf.get(id);
    const { province, district } = placeOf(school);
    return {
      id,
      name: (school.schoolName || "School").trim(),
      place: shortPlace(school),
      province,
      district,
      logoUrl: profile.logoUrl || profile.coverImageUrl || "",
      about: profile.summary || profile.tagline || "",
      studentCount: studentsOf.get(id)?.count || 0,
      awardCount: prizesOf.get(id)?.count || 0,
      onHome: !profile.hiddenFromHome,
      href: `/schools/${id}`,
      score: scores.get(id),
    };
  // Its points are between a school and Praavyo: visitors get only the order.
  })).map(({ score: _score, ...school }) => school);
}

export const getPublicSchools = unstable_cache(loadPublicSchools, ["public-schools-directory-v4"], {
  revalidate: 300,
  tags: ["public-schools-directory"],
});
