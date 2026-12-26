import mongoose from "mongoose";
import CasReport from "@pravyo/db/models/cas/CasReport";
import InternalExamReport from "@pravyo/db/models/cas/InternalExamReport";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import SiteVisit from "@pravyo/db/models/SiteVisit";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";
import { publicWriting } from "@/lib/public/publicWritings";
import { DAY, LOOK_BACK_DAYS, scoreSchool } from "@/lib/schools/schoolScore";
import Event from "@/models/Event";
import ParticipationRequest from "@/models/ParticipationRequest";
import SchoolGalleryAlbum from "@/models/SchoolGalleryAlbum";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import Student from "@/models/Student";
import TrainingRegistration from "@/models/TrainingRegistration";
import User from "@/models/User";

const ACTIVE_DAYS = 30;
const FEWEST_LETTERS_ABOUT = 100;
const FEWEST_LETTERS_WRITING = 150;
// A school's own event counts once it is one: with several students in it.
const FEWEST_IN_OWN_EVENT = 5;

/** The points of each school: Map(id -> what scoreSchool gives). Always from the records, nothing is stored. */
export async function loadSchoolScores(schoolIds, now = new Date()) {
  const ids = schoolIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  if (ids.length === 0) return new Map();
  const school = { $in: ids };
  const active = new Date(now - ACTIVE_DAYS * DAY);
  const since = new Date(now - LOOK_BACK_DAYS * DAY);
  const published = { $match: { school, status: "PUBLISHED", publishedAt: { $gte: since, $lte: now } } };

  const [profiles, users, albums, memberships, visits, signIns, students, results, pieces, requests, trainings] = await Promise.all([
    SchoolShowcaseProfile.find({ school }).select("school logoUrl coverImageUrl bannerImageUrl summary").lean(),
    User.find({ _id: school }).select("schoolMapEmbedUrl").lean(),
    SchoolGalleryAlbum.distinct("school", { school, status: "PUBLIC", "photos.0": { $exists: true } }),
    TeacherMembership.find({ school, status: "ACTIVE" }).select("school teacher").lean(),
    SiteVisit.aggregate([{ $match: { school, role: "TEACHER", lastSeenAt: { $gte: active } } }, { $group: { _id: { school: "$school", teacher: "$account" } } }]),
    SignInEvent.aggregate([{ $match: { success: true, accountType: "TEACHER", accountId: { $ne: null }, school, createdAt: { $gte: active } } }, { $group: { _id: { school: "$school", teacher: "$accountId" } } }]),
    Student.aggregate([{ $match: { school, status: "ACTIVE", isDeleted: { $ne: true } } }, { $group: { _id: "$school", count: { $sum: 1 } } }]),
    // Each student once, by the newest card of either exam.
    CasReport.aggregate([
      published,
      { $project: { school: 1, student: 1, publishedAt: 1 } },
      { $unionWith: { coll: InternalExamReport.collection.name, pipeline: [published, { $project: { school: 1, student: 1, publishedAt: 1 } }] } },
      { $group: { _id: { school: "$school", student: "$student" }, at: { $max: "$publishedAt" } } },
      { $group: { _id: { school: "$_id.school", day: { $dateTrunc: { date: "$at", unit: "day" } } }, students: { $sum: 1 } } },
    ]),
    SchoolMagazineArticle.aggregate([
      { $match: { $and: [await publicWriting(), { school, publishedAt: { $gte: since, $lte: now } }] } },
      { $match: { $expr: { $gte: [{ $strLenCP: { $ifNull: ["$content", ""] } }, FEWEST_LETTERS_WRITING] } } },
      { $project: { school: 1, student: "$authorStudent", at: "$publishedAt" } },
    ]),
    ParticipationRequest.aggregate([
      { $match: { school, status: { $in: ["APPROVED", "ENROLLED"] }, requestedAt: { $gte: since, $lte: now } } },
      { $group: { _id: { school: "$school", event: "$event" }, students: { $addToSet: "$student" }, at: { $max: "$requestedAt" } } },
      { $project: { at: 1, count: { $size: "$students" } } },
    ]),
    TrainingRegistration.find({ school, status: "COMPLETED", completedAt: { $gte: since, $lte: now } }).select("school completedAt").lean(),
  ]);
  const events = await Event.find({ _id: { $in: [...new Set(requests.map(({ _id }) => String(_id.event)))] } }).select("school").lean();
  const ownerOf = new Map(events.map((event) => [String(event._id), String(event.school || "")]));

  const of = (rows, id, key = (row) => row.school) => rows.filter((row) => String(key(row)) === id);
  const grouped = (row) => row._id.school;
  return new Map(ids.map(String).map((id) => {
    const profile = of(profiles, id)[0];
    const teachers = new Set(of(memberships, id).map(({ teacher }) => String(teacher)));
    const seen = new Set([...of(visits, id, grouped), ...of(signIns, id, grouped)].map(({ _id }) => String(_id.teacher)));
    return [id, scoreSchool({
      profile: {
        logo: Boolean(profile?.logoUrl || profile?.coverImageUrl),
        cover: Boolean(profile?.bannerImageUrl),
        about: (profile?.summary || "").trim().length >= FEWEST_LETTERS_ABOUT,
        map: Boolean(parseGoogleMapEmbed(users.find(({ _id }) => String(_id) === id)?.schoolMapEmbedUrl).url),
        gallery: albums.some((album) => String(album) === id),
      },
      teachers: teachers.size,
      activeTeachers: [...teachers].filter((teacher) => seen.has(teacher)).length,
      students: of(students, id, ({ _id }) => _id)[0]?.count || 0,
      results: of(results, id, grouped).map((row) => ({ at: row._id.day, students: row.students })),
      pieces: of(pieces, id).map(({ student, at }) => ({ student: String(student), at })),
      joined: [
        ...of(requests, id, grouped).filter(({ _id, count }) => {
          const owner = ownerOf.get(String(_id.event));
          return owner !== undefined && (owner !== id || count >= FEWEST_IN_OWN_EVENT);
        }).map(({ at }) => ({ at })),
        ...of(trainings, id).map(({ completedAt }) => ({ at: completedAt })),
      ],
    }, now)];
  }));
}
