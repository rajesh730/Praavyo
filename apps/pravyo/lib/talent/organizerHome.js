import Event from "@/models/Event";
import ParticipationRequest from "@/models/ParticipationRequest";
import Training from "@/models/Training";
import User from "@/models/User";
import { canSignIn } from "@/lib/admin/accounts";
import { ORGANIZER_CARD_FIELDS, organizerCard } from "@/lib/talent/organizerBranding";

const DAY = 24 * 60 * 60 * 1000;
const live = (organizerId) => ({ ownerType: "ORGANIZER", ownerId: organizerId, status: "APPROVED" });

/** The organisation's nearest event that is not over, with how many joined; or null. */
export async function nextOrganizerEvent(organizerId) {
  const event = await Event.findOne({ ...live(organizerId), lifecycleStatus: "ACTIVE", resultsPublished: { $ne: true }, date: { $gte: new Date(Date.now() - DAY) } })
    .sort({ date: 1 })
    .select("title date startTime endTime location")
    .lean();
  if (!event) return null;
  const joined = await ParticipationRequest.countDocuments({ event: event._id, status: { $in: ["APPROVED", "ENROLLED"] } });
  return { id: String(event._id), title: event.title, date: event.date.toISOString(), startTime: event.startTime || "", endTime: event.endTime || "", location: event.location || "", joined };
}

/** My Profile: what schools read, and how much the organisation has run. */
export async function loadOrganizerProfile(organizerId) {
  const user = await User.findOne({ _id: organizerId, role: "ORGANIZER" }).select(`${ORGANIZER_CARD_FIELDS} status organizationHidden`).lean();
  if (!user) return null;
  const trainings = { ownerType: "ORGANIZER", organizer: organizerId, status: { $in: ["PUBLISHED", "CLOSED"] } };
  const [eventCount, lastEvent, trainingCount, lastTraining] = await Promise.all([
    Event.countDocuments(live(organizerId)),
    Event.findOne(live(organizerId)).sort({ date: -1 }).select("title").lean(),
    Training.countDocuments(trainings),
    Training.findOne(trainings).sort({ createdAt: -1 }).select("title").lean(),
  ]);
  return { ...organizerCard(user), isPublic: canSignIn(user.status) && !user.organizationHidden, eventCount, lastEvent: lastEvent?.title || "", trainingCount, lastTraining: lastTraining?.title || "" };
}
