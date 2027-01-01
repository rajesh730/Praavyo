import { bsMonthLayout, bsParts, formatMonthYear, normalizeCalendar, parseBsNumeric } from "@pravyo/core/nepaliDate";
import { addDays } from "./absenceWords";

const two = (number) => String(number).padStart(2, "0");
// Noon, so no clock on earth moves it to another day.
export const dateOf = (day) => new Date(`${day}T12:00:00`);
const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

/** One month in the reader's own calendar. `back`: 0 is the month of `today`, 1 the one before. */
export function monthOf(today, calendar, back = 0, lang = "en") {
  const date = dateOf(today);
  const bs = normalizeCalendar(calendar) === "BS" ? bsParts(date) : null;
  let first;
  let length;
  if (bs) {
    const index = bs.year * 12 + bs.month - back;
    const [year, month] = [Math.floor(index / 12), index % 12];
    first = parseBsNumeric(`${year}/${month + 1}/1`)?.ad;
    length = bsMonthLayout(year, month)?.days;
  }
  if (!first || !length) {
    first = new Date(date.getFullYear(), date.getMonth() - back, 1, 12);
    length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  }
  const from = dayOf(first);
  return {
    title: formatMonthYear(dateOf(from), calendar, lang),
    weekday: dateOf(from).getDay(),
    from,
    to: addDays(from, length - 1),
    days: Array.from({ length }, (_, index) => addDays(from, index)),
  };
}

export function countDays(month, days) {
  const count = { PRESENT: 0, LEAVE: 0, ABSENT: 0 };
  for (const day of month.days) if (days[day]) count[days[day]] += 1;
  return count;
}
