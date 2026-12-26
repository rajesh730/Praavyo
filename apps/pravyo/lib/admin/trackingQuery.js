import mongoose from "mongoose";
import { PERIODS, addDays, lastSpans, periodKind } from "@/lib/shared/periods";

/**
 * Shared query parsing for the Super Admin tracking APIs
 * (/api/admin/activity and /api/admin/sign-ins).
 */
export const PAGE_SIZE = 50;

/** NPT is UTC+05:45 all year (no daylight saving). */
const NPT_OFFSET = "+05:45";

/** The moment a Nepal day ("2026-12-26") begins. */
export const startOfNepalDay = (day) => new Date(`${day}T00:00:00.000${NPT_OFFSET}`);

const spanBy = (value, spans, start) => ({
  $switch: { branches: [...spans].reverse().map((span) => ({ case: { $gte: [value, start(span.start)] }, then: span.start })), default: null },
});
/** In an aggregation: the span (its start) a date field falls in. */
export const spanOf = (field, spans) => spanBy(`$${field}`, spans, startOfNepalDay);
/** The same for a visit, which keeps its Nepal day. */
export const spanOfDay = (spans) => spanBy("$day", spans, (start) => start);

/**
 * The spans of a list with a chart, from ?period=day|week|month|year&calendar
 * and &at= (the start of the chosen one; the running one without it), with the
 * createdAt filters of the chosen one (`within`) and of the whole chart.
 */
export function chosenPeriod(searchParams, now = new Date()) {
  const kind = periodKind(searchParams.get("period"));
  const spans = lastSpans(kind, searchParams.get("calendar"), PERIODS[kind].count, now);
  const span = spans.find(({ start }) => start === searchParams.get("at")) || spans.at(-1);
  return {
    kind,
    spans,
    within: { $gte: startOfNepalDay(span.start), $lt: startOfNepalDay(addDays(span.end, 1)) },
    charted: { $gte: startOfNepalDay(spans[0].start) },
  };
}

export function pageNumber(searchParams) {
  const page = Number.parseInt(searchParams.get("page") || "1", 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 10000) : 1;
}

export function objectId(value) {
  return value && mongoose.Types.ObjectId.isValid(String(value))
    ? new mongoose.Types.ObjectId(String(value))
    : null;
}

/** Case-insensitive "contains" regex for a typed search, safely escaped. */
export function searchRegex(value) {
  const text = String(value || "").trim().slice(0, 100);
  return text ? new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
}
