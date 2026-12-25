import { cache } from "react";
import mongoose from "mongoose";
import { getAdmissionSeason } from "@/lib/admissions/schoolAdmission";
import { getActiveCertificateFilter, isPrize } from "@/lib/events/certificates";
import connectDB from "@/lib/infrastructure/db";
import { loadPublicMagazines } from "@/lib/public/publicMagazines";
import { shortPlace } from "@/lib/location/schoolPlace";
import { formatPlacement } from "@/lib/shared/displayFormat";
import { normalizeImageUrl } from "@/lib/shared/imageUrls";
import Achievement from "@/models/Achievement";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import User from "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";

// A prize is open to everyone once Praavyo has published the results of its event.
const isOpenPrize = ({ event, ...achievement }) =>
  isPrize(achievement) && event?.eventScope === "PLATFORM" && event.publicResultsEnabled && event.resultsPublished;

/** Everything the public page of one school shows, or null when there is no such school. Asked for once per visit. */
export const getPublicSchoolPage = cache(async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const school = await User.findOne({ _id: id, role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } })
    .select("schoolName principalName schoolLocation province district municipality schoolMapEmbedUrl website establishedYear")
    .lean();
  if (!school) return null;

  const [profile, achievements, magazines, students, teachers, { season, schoolGrades }] = await Promise.all([
    SchoolShowcaseProfile.findOne({ school: id, visibility: "PUBLIC" }).lean(),
    Achievement.find({ school: id, isPublic: true, ...getActiveCertificateFilter() })
      .select("title placement awardedAt certificateUrl certificateRecipientName teamName")
      .populate("student", "name grade")
      .populate("event", "title eventScope publicResultsEnabled resultsPublished")
      .sort({ awardedAt: -1 })
      .limit(200)
      .lean(),
    loadPublicMagazines({ school: id }, 6),
    Student.countDocuments({ school: id, status: "ACTIVE", isDeleted: { $ne: true } }),
    TeacherMembership.countDocuments({ school: id, status: "ACTIVE" }),
    getAdmissionSeason(id),
  ]);

  return {
    id: String(school._id),
    name: school.schoolName || "School",
    place: shortPlace(school),
    address: school.schoolLocation || "",
    mapEmbedUrl: school.schoolMapEmbedUrl || "",
    principal: school.principalName || "",
    established: school.establishedYear || "",
    students, teachers,
    grades: schoolGrades,
    admission: season && { isOpen: season.isOpen, academicYear: season.academicYear, grades: season.grades, deadline: season.deadline, note: season.note },
    logoUrl: normalizeImageUrl(profile?.logoUrl || profile?.coverImageUrl),
    bannerUrl: normalizeImageUrl(profile?.bannerImageUrl),
    tagline: profile?.tagline || "",
    motto: profile?.motto || "",
    story: profile?.summary || "",
    contact: { phone: profile?.contactPhone || "", email: profile?.contactEmail || "", website: profile?.websiteUrl || school.website || "", pages: { ...profile?.socialLinks } },
    prizes: achievements.filter(isOpenPrize).map((achievement) => ({
      id: String(achievement._id),
      name: achievement.certificateRecipientName || achievement.student?.name || achievement.teamName || "Student",
      prize: formatPlacement(achievement.placement),
      grade: achievement.student?.grade || "",
      url: achievement.certificateUrl || "",
      event: { title: achievement.event.title || achievement.title, href: `/events/${achievement.event._id}` },
    })),
    // Its own name on every magazine would say nothing new here.
    magazines: magazines.map((issue) => ({ ...issue, schoolName: "" })),
  };
});
