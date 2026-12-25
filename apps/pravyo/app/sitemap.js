import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { PUBLIC_STUDENT } from "@/lib/public/publicStudent";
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
    "/notices",
    "/login",
    "/register",
    "/register/school",
    "/student/register",
    "/organizer/apply",
    "/student/login",
    "/privacy",
    "/terms",
    "/contact",
  ].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "weekly" : "daily",
    priority: path === "" ? 1 : 0.7,
  }));

  const otherStaticRoutes = ["/student-voices", "/winners"].map((path) => ({
    url: `${siteUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 0.7,
  }));

  await connectDB();

  const [events, schoolProfiles, writings] = await Promise.all([
    Event.find({
      visibility: "PUBLIC",
      status: "APPROVED",
      lifecycleStatus: { $ne: "ARCHIVED" },
    })
      .select("_id updatedAt")
      .lean(),
    SchoolShowcaseProfile.find({ visibility: "PUBLIC" })
      .select("school updatedAt")
      .lean(),
    // Approved, publicly-published writing — the core "student voice" content,
    // plus the authors who therefore have a public, indexable portfolio.
    SchoolMagazineArticle.find({
      status: "APPROVED",
      isPublished: true,
      isDeleted: { $ne: true },
    })
      .select("_id authorStudent publishedAt updatedAt")
      .lean(),
  ]);

  const eventRoutes = events.map((event) => ({
    url: `${siteUrl}/events/${event._id}`,
    lastModified: event.updatedAt || new Date(),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const schoolRoutes = schoolProfiles
    .filter((profile) => profile.school)
    .map((profile) => ({
      url: `${siteUrl}/schools/${profile.school}`,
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

  return [
    ...staticRoutes,
    ...otherStaticRoutes,
    ...eventRoutes,
    ...schoolRoutes,
    ...writingRoutes,
    ...portfolioRoutes,
  ];
}
