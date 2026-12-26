import mongoose from "mongoose";
import connectDB from "@/lib/infrastructure/db";
import { shortPlace } from "@/lib/location/schoolPlace";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import { PUBLIC_ORGANISATION } from "@/lib/public/publicOrganisation";
import { getWinners } from "@/lib/public/publicWinners";
import { PUBLIC_TRAINING_STATUSES } from "@/lib/events/certificates";
import { readSocialLinks } from "@/lib/talent/socialLinks";
import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import User from "@/models/User";

export { PUBLIC_ORGANISATION };
// Never the contact person, phone or email: those are for schools.
const FIELDS = "organizationName organizationType organizationAbout organizationLogoUrl organizationSpecialities organizationMapUrl organizationCoverUrl organizationPhotos organizationSocial website province district municipality";
const BESIDE = 6;

const forVisitors = (user) => ({
  id: String(user._id),
  name: user.organizationName || "Organisation",
  type: user.organizationType || "",
  about: user.organizationAbout || "",
  specialities: [...(user.organizationSpecialities || [])],
  mapUrl: user.organizationMapUrl || "",
  coverUrl: user.organizationCoverUrl || "",
  photos: [...(user.organizationPhotos || [])],
  social: readSocialLinks(user.organizationSocial).links,
  place: shortPlace(user),
  website: /^https?:\/\//i.test(user.website || "") ? user.website : "",
  logoUrl: user.organizationLogoUrl || "",
});

export async function getPublicOrganisations() {
  await connectDB();
  const users = await User.find(PUBLIC_ORGANISATION).select(FIELDS).sort({ organizationName: 1 }).lean();
  return users.map(forVisitors);
}

/** The few beside the home page. With more than fit, each day starts further on, so all take their turn. */
export function takeTurns(organisations, now = new Date()) {
  if (organisations.length <= BESIDE) return { shown: organisations, more: false };
  const start = (Math.floor(now.getTime() / 86400000) * BESIDE) % organisations.length;
  return { shown: [...organisations.slice(start), ...organisations.slice(0, start)].slice(0, BESIDE), more: true };
}

/** The trainings Praavyo approved for it, newest first, with how many schools joined. Never who took part. */
async function trainingsOf(organizer) {
  const trainings = await Training.find({ ownerType: "ORGANIZER", organizer, status: { $in: PUBLIC_TRAINING_STATUSES } })
    .select("title audience grades duration").sort({ createdAt: -1 }).limit(20).lean();
  const joined = trainings.length ? await TrainingRegistration.aggregate([
    { $match: { training: { $in: trainings.map(({ _id }) => _id) } } },
    { $group: { _id: "$training", schools: { $sum: 1 } } },
  ]) : [];
  const schools = new Map(joined.map((row) => [String(row._id), row.schools]));
  return trainings.map(({ _id, title, audience, grades, duration }) => ({
    id: String(_id), title, audience, grades: [...(grades || [])], duration: duration || "", schoolCount: schools.get(String(_id)) || 0,
  }));
}

/** The address of an organisation's public profile, or "" when it has none. */
export async function publicOrganisationHref(id) {
  return mongoose.isValidObjectId(id) && (await User.exists({ ...PUBLIC_ORGANISATION, _id: id })) ? `/organisations/${id}` : "";
}

/** One organisation with its public events, trainings and winners, or null. */
export async function getPublicOrganisation(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();
  const user = await User.findOne({ ...PUBLIC_ORGANISATION, _id: id }).select(FIELDS).lean();
  if (!user) return null;
  const [{ events }, trainings, winners] = await Promise.all([
    getPublicEventsHubData(),
    trainingsOf(user._id),
    getWinners({ ownerType: "ORGANIZER", ownerId: user._id }),
  ]);
  return { ...forVisitors(user), trainings, winners, events: events.filter(({ organizerId }) => organizerId === String(user._id)) };
}
