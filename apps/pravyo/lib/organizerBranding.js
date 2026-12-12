import User from "@/models/User";

const idOf = (value) => String(value?._id || value || "");

export function isOrganizerEvent(event) {
  return event?.ownerType === "ORGANIZER" || event?.eventOwnershipType === "ORGANIZER_EVENT";
}

/**
 * Name and logo of each talent organiser that owns one of these events, keyed
 * by organiser id: { name, logoUrl }. Events not run by an organiser are skipped.
 */
export async function loadOrganizerBrands(events = []) {
  const ids = [
    ...new Set(
      events
        .filter(isOrganizerEvent)
        .map((event) => idOf(event.ownerId || event.createdBy))
        .filter(Boolean)
    ),
  ];
  if (ids.length === 0) return new Map();
  const users = await User.find({ _id: { $in: ids }, role: "ORGANIZER" })
    .select("name organizationName organizationLogoUrl")
    .lean();
  return new Map(
    users.map((user) => [
      idOf(user._id),
      {
        name: user.organizationName || user.name || "Organiser",
        logoUrl: user.organizationLogoUrl || "",
      },
    ])
  );
}

/** The organiser brand for one event, or null. */
export function organizerBrandFor(event, brands) {
  if (!isOrganizerEvent(event)) return null;
  return brands.get(idOf(event.ownerId || event.createdBy)) || null;
}
