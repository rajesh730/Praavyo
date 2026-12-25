import { placeOf, shortPlace } from "@/lib/location/schoolPlace";

/** Praavyo's own pages that show chosen schools: [placement, tab, how it is said]. */
export const PLACEMENTS = [["HOME_SPOTLIGHT", "Home page", "home page"], ["SCHOOLS_SPOTLIGHT", "Schools page", "Schools page"]];

/** The newest record of each school for one page; a school may have older ones. */
function newestBySchool(promotions, placement) {
  const newest = new Map();
  for (const promotion of promotions) {
    if (promotion.placement !== placement || !promotion.school) continue;
    const other = newest.get(promotion.school.id);
    if (!other || new Date(promotion.updatedAt) > new Date(other.updatedAt)) newest.set(promotion.school.id, promotion);
  }
  return newest;
}
const isShown = (record) => record?.status === "ACTIVE";

/**
 * Every school that can be shown on one page, those shown there first.
 * `saved`: records changed since; they change a row, never its place.
 */
export function spotlightRows({ schools, promotions }, placement, saved = []) {
  const before = newestBySchool(promotions, placement);
  const now = newestBySchool([...promotions, ...saved], placement);
  return [...schools]
    .sort((a, b) => Number(isShown(before.get(b.id))) - Number(isShown(before.get(a.id))))
    .map((school) => {
      const record = now.get(school.id);
      const address = { ...school, schoolLocation: school.location };
      return {
        id: school.id,
        name: school.name,
        person: school.principalName,
        email: school.email,
        ...placeOf(address),
        place: shortPlace(address),
        record,
        shown: isShown(record),
        often: isShown(record) && record.priority === "PREMIUM",
      };
    });
}

/** What to send for a choice, `{ shown }` or `{ often }`, and what to say after it. */
export function spotlightChange({ id, name, record, shown, often }, placement, wanted) {
  const next = { shown, often, ...wanted };
  const page = PLACEMENTS.find(([key]) => key === placement)[2];
  return {
    // The address wants all of a record. Switched off, a school loses its extra turns too.
    request: [record ? "PATCH" : "POST", `/api/admin/school-promotions${record ? `/${record.id}` : ""}`, {
      school: id,
      placement,
      status: next.shown ? "ACTIVE" : "PAUSED",
      priority: next.shown && next.often ? "PREMIUM" : "STANDARD",
      destinationUrl: record?.destinationUrl || "",
      notes: record?.notes || "",
    }],
    done: "shown" in wanted
      ? `${name} is ${next.shown ? `shown on the ${page}` : `not shown on the ${page} any more`}`
      : `${name} is shown ${next.often ? "more often" : "as often as others"}`,
  };
}
