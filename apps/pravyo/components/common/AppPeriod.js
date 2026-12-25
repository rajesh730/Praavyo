"use client";

import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/shared/nepaliDate";

/**
 * "January 2026 – March 2026" in the viewer's calendar, or one month when both
 * are the same. `endWords` says what stands for an end that has not come yet.
 */
export default function AppPeriod({ start, end, endWords = "" }) {
  const { calendar } = useCalendarPreference();
  const from = formatMonthYear(start, calendar);
  const to = end ? formatMonthYear(end, calendar) : endWords;
  return from && to && from !== to ? `${from} – ${to}` : from || to;
}
