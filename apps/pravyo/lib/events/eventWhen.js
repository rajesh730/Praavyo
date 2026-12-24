/** Where and when an event or a round is, cleaned on save and worded for people. */

export const PLACE_MAX_LENGTH = 160;

/** "HH:MM" from a time input, or "" when empty or not a time. */
export function cleanEventTime(value) {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(String(value || "").trim());
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : "";
}

export const cleanPlace = (value) => String(value || "").replace(/\s+/g, " ").trim().slice(0, PLACE_MAX_LENGTH);

/** "14:30" is "2:30 PM". */
export function formatEventTime(value) {
  const time = cleanEventTime(value);
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

/** "10:00 AM to 1:00 PM", the start alone, or "". */
export function eventTimeText(record) {
  const start = formatEventTime(record?.startTime);
  const end = formatEventTime(record?.endTime);
  return start && end ? `${start} to ${end}` : start;
}

/** Date, time and place in one plain English sentence part, for messages. */
export function whenAndWhere(record) {
  const date = record?.date ? new Date(record.date) : null;
  const day =
    date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kathmandu" })
      : "";
  return [day, eventTimeText(record), cleanPlace(record?.location)].filter(Boolean).join(", ");
}

const dayKey = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

/** Did the date, time or place that people plan around change? */
export function whenOrWhereChanged(before, after) {
  return (
    dayKey(before?.date) !== dayKey(after?.date) ||
    ["startTime", "endTime"].some((key) => cleanEventTime(before?.[key]) !== cleanEventTime(after?.[key])) ||
    cleanPlace(before?.location) !== cleanPlace(after?.location)
  );
}

/** What follows the date on an event card: ", 10:00 AM, School ground". */
export const whenLine = (record) =>
  [eventTimeText(record), cleanPlace(record?.location)].filter(Boolean).map((part) => `, ${part}`).join("");
