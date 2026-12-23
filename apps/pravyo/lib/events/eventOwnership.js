/** Who runs an event: SCHOOL_EVENT, PLATFORM_EVENT or ORGANIZER_EVENT. */
export function resolveEventOwnership(event) {
  if (event?.eventOwnershipType) return event.eventOwnershipType;
  return event?.eventScope === "SCHOOL" ? "SCHOOL_EVENT" : "PLATFORM_EVENT";
}
