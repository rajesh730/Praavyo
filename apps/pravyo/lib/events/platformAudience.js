import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import { findAudienceSchoolIds } from "@/lib/schools/schoolAudience";

const NATIONWIDE = "NATIONWIDE";
const keyOf = (targeting = {}) =>
  JSON.stringify([
    targeting?.reachType || NATIONWIDE,
    targeting?.province || "",
    targeting?.district || "",
    targeting?.municipality || "",
    (targeting?.selectedSchools || []).map(String).sort(),
  ]);

/** Is this event only for some schools, so the others must not see it? */
export function isForSomeSchools(event) {
  return event?.ownerType === "ORGANIZER" || (event?.targeting?.reachType || NATIONWIDE) !== NATIONWIDE;
}

/** Why the schools of a Praavyo event cannot change to these, or "". */
export async function audienceChangeProblem(event, targeting) {
  if (keyOf(event.targeting) === keyOf(targeting)) return "";
  const inside = new Set((await findAudienceSchoolIds(targeting)).map(String));
  if (!inside.size && !event.openToIndependents) return "No active school matches this choice.";
  const joined = await EventSchoolInvitation.find({ event: event._id, status: "APPROVED" }).distinct("school");
  const outside = joined.filter((id) => !inside.has(String(id))).length;
  return outside
    ? `${outside} ${outside === 1 ? "school that has" : "schools that have"} already joined would be left out. Keep them in your choice.`
    : "";
}
