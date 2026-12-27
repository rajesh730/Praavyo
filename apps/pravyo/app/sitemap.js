import connectDB from "@/lib/infrastructure/db";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { deskLessons } from "@/lib/desk/desk";
import { getPublicOrganisations } from "@/lib/public/publicOrganisations";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import { getPublicTrainings } from "@/lib/trainings/publicTrainings";
import { PUBLIC_STUDENT } from "@/lib/public/publicStudent";
import { publicWriting } from "@/lib/public/publicWritings";
import Student from "@/models/Student";
import "@/models/User";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.praavyo.com";
export const revalidate = 3600;

export default async function sitemap() {
  const staticRoutes = [
    "",
    "/events",
    "/schools",
    "/login",
    "/register",
    "/register/school",
    "/student/register",
    "/organizer/apply",
    "/student/login",
    "/privacy",
    "/terms",
    "/contact",
    "/install",
  ].map((path) => ({
    // No lastModified: Google stops trusting dates that always say today.
    url: `${siteUrl}${path}`,
    changeFrequency: path === "" ? "weekly" : "daily",
    priority: path === "" ? 1 : 0.7,
  }));

  const otherStaticRoutes = ["/student-voices", "/winners", "/trainings", "/organisations"].map((path) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  await connectDB();

  const [{ events }, schoolProfiles, writings] = await Promise.all([
    // Only the events that the Events page shows to a visitor.
    getPublicEventsHubData(),
    SchoolShowcaseProfile.find({ visibility: "PUBLIC" })
      .select("school updatedAt")
      .populate({ path: "school", match: { role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } }, select: "_id" })
      .lean(),
    // Approved, publicly-published writing — the core "student voice" content,
    // plus the authors who therefore have a public, indexable portfolio.
    SchoolMagazineArticle.find(await publicWriting())
      .select("_id authorStudent publishedAt updatedAt")
      .lean(),
  ]);

  const eventRoutes = events.map((event) => ({
    url: `${siteUrl}/events/${event.id}`,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const schoolRoutes = schoolProfiles
    .filter((profile) => profile.school)
    .map((profile) => ({
      url: `${siteUrl}/schools/${profile.school._id}`,
      lastModified: profile.updatedAt || new Date(),
      changeFrequency: "weekly",
      priority: 0.75,
    }));

  const writingRoutes = writings.map((writing) => ({
    url: `${siteUrl}/writings/${writing._id}`,
    lastModified: writing.publishedAt || writing.updatedAt || new Date(),
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // The writers whose own page is public: a private one is nobody's to find.
  const writers = await Student.find({ ...PUBLIC_STUDENT, _id: { $in: writings.map(({ authorStudent }) => authorStudent).filter(Boolean) } })
    .select("_id updatedAt")
    .lean();
  const portfolioRoutes = writers.map((writer) => ({
    url: `${siteUrl}/students/${writer._id}`,
    lastModified: writer.updatedAt || new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const trainingRoutes = (await getPublicTrainings()).map(({ id }) => ({
    url: `${siteUrl}/trainings/${id}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const organisationRoutes = (await getPublicOrganisations()).map(({ id }) => ({
    url: `${siteUrl}/organisations/${id}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const lessonRoutes = (await deskLessons()).map(({ film }) => ({
    url: `${siteUrl}/learn/${film}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    ...staticRoutes,
    ...otherStaticRoutes,
    ...eventRoutes,
    ...schoolRoutes,
    ...writingRoutes,
    ...portfolioRoutes,
    ...organisationRoutes,
    ...trainingRoutes,
    ...lessonRoutes,
  ];
}
