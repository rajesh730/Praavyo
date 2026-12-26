import { readSocialLinks } from "@/lib/talent/socialLinks";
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
        id: idOf(user._id),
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

export const ORGANIZER_CARD_FIELDS =
  "name email phone province district municipality website organizationName organizationType organizationAbout organizationLogoUrl organizationSpecialities organizationMapUrl organizationCoverUrl organizationPhotos organizationSocial";

/** The same without a person to call: for students. */
export function organizerCardForStudents(user) {
  const { contactName: _name, phone: _phone, email: _email, ...card } = organizerCard(user);
  return card;
}

/** What a school needs to judge an organisation: who they are and who to call. */
export function organizerCard(user) {
  return {
    id: idOf(user),
    name: user?.organizationName || user?.name || "Organisation",
    type: user?.organizationType || "",
    logoUrl: user?.organizationLogoUrl || "",
    about: user?.organizationAbout || "",
    specialities: [...(user?.organizationSpecialities || [])],
    mapUrl: user?.organizationMapUrl || "",
    coverUrl: user?.organizationCoverUrl || "",
    photos: [...(user?.organizationPhotos || [])],
    social: readSocialLinks(user?.organizationSocial).links,
    location: [user?.municipality, user?.district, user?.province].filter(Boolean).join(", "),
    contactName: user?.name || "",
    phone: user?.phone || "",
    email: user?.email || "",
    website: /^https?:\/\//i.test(user?.website || "") ? user.website : "",
  };
}
