import connectDB from "@/lib/infrastructure/db";
import { getEventPublicStatus } from "@/lib/events/eventUiStatus";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import { PUBLIC_ORGANISATION } from "@/lib/public/publicOrganisation";
import Event from "@/models/Event";
import User from "@/models/User";

/** Every public event of Praavyo and of an organisation, for the list a visitor sees. */
export async function getPublicEventsHubData() {
  await connectDB();
  const events = await Event.find({
    eventScope: "PLATFORM",
    visibility: "PUBLIC",
    status: "APPROVED",
    lifecycleStatus: { $ne: "ARCHIVED" },
  })
    .select("title date registrationDeadline registrationClosedAt eventScope lifecycleStatus eventWorkflowStatus resultsPublished publicResultsEnabled eventOwnershipType ownerType ownerId createdBy")
    .lean();
  const [brands, organisations] = await Promise.all([loadOrganizerBrands(events), User.find(PUBLIC_ORGANISATION).select("_id").lean()]);
  // An organisation that is blocked or hidden takes its events with it.
  const isOpen = new Set(organisations.map(({ _id }) => String(_id)));
  const shown = events.filter((event) => event.ownerType !== "ORGANIZER" || isOpen.has(String(event.ownerId || event.createdBy)));
  return {
    events: shown.map((event) => ({
      organizerId: organizerBrandFor(event, brands)?.id || "",
      id: String(event._id),
      title: event.title,
      date: event.date ? new Date(event.date).toISOString() : null,
      organizerName: organizerBrandFor(event, brands)?.name || "Praavyo",
      status: getEventPublicStatus(event),
    })),
  };
}
