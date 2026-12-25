import connectDB from "@/lib/infrastructure/db";
import { getEventPublicStatus } from "@/lib/events/eventUiStatus";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import Event from "@/models/Event";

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
  const brands = await loadOrganizerBrands(events);
  return {
    events: events.map((event) => ({
      id: String(event._id),
      title: event.title,
      date: event.date ? new Date(event.date).toISOString() : null,
      organizerName: organizerBrandFor(event, brands)?.name || "Praavyo",
      status: getEventPublicStatus(event),
    })),
  };
}
