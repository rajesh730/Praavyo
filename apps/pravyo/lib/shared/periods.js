import { bsParts, dateTileParts, formatDate, formatMonthYear, normalizeCalendar, parseBsNumeric } from "@pravyo/core/nepaliDate";
import { nepalDay } from "@/lib/shared/nepalTime";

/**
 * Days, weeks, months and years for charts and their numbers. A span is
 * `{ start, end }`, both Nepal days as "2026-12-26"; its start names it. Weeks
 * begin on Sunday. Months and years are those of the reader's calendar, so
 * under BS a month is Poush, not December.
 */
export const PERIODS = {
  day: { label: "Daily", each: "Each day", count: 30, step: 5, now: "Today", before: "yesterday" },
  week: { label: "Weekly", each: "Each week", count: 12, step: 3, now: "This week", before: "last week" },
  month: { label: "Monthly", each: "Each month", count: 12, step: 2, now: "This month", before: "last month" },
  year: { label: "Yearly", each: "Each year", count: 5, step: 1, now: "This year", before: "last year" },
};

export const periodKind = (value) => (Object.hasOwn(PERIODS, value) ? value : "day");

const pad = (number) => String(number).padStart(2, "0");
const dayOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** A day at noon on this machine, whatever its time zone: only for reading its date. */
const noon = (day) => new Date(`${day}T12:00:00`);

export function addDays(day, days) {
  const date = noon(day);
  date.setDate(date.getDate() + days);
  return dayOf(date);
}

function startOf(kind, day, calendar) {
  if (kind === "day") return day;
  if (kind === "week") return addDays(day, -noon(day).getDay());
  const bs = normalizeCalendar(calendar) === "BS" ? bsParts(noon(day)) : null;
  if (bs) return dayOf(parseBsNumeric(`${bs.year}/${kind === "year" ? 1 : bs.month + 1}/1`).ad);
  return kind === "year" ? `${day.slice(0, 4)}-01-01` : `${day.slice(0, 7)}-01`;
}

/** The last `count` spans, oldest first; the last one is running now. */
export function lastSpans(kind, calendar, count, now = new Date()) {
  const spans = [];
  let end = nepalDay(now);
  while (spans.length < count) {
    const start = startOf(kind, end, calendar);
    spans.unshift({ start, end });
    end = addDays(start, -1);
  }
  return spans;
}

/** "Dec 26, 2026", "Dec 20 – Dec 26, 2026", "December 2026", "2026", or the same in Nepali. */
export function spanName(kind, { start, end }, calendar) {
  if (kind === "week") return `${formatDate(noon(start), calendar, { withYear: false })} – ${formatDate(noon(end), calendar)}`;
  if (kind === "month") return formatMonthYear(noon(start), calendar);
  if (kind === "year") return dateTileParts(noon(start), calendar).year;
  return formatDate(noon(start), calendar);
}

/** The short name under a bar. */
export function spanTick(kind, { start }, calendar) {
  if (kind === "week") return formatDate(noon(start), calendar, { withYear: false });
  return dateTileParts(noon(start), calendar)[kind];
}
