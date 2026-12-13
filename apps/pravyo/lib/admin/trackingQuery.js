import mongoose from "mongoose";

/**
 * Shared query parsing for the Super Admin tracking APIs
 * (/api/admin/activity and /api/admin/sign-ins).
 */
export const PAGE_SIZE = 50;

/** NPT is UTC+05:45 all year (no daylight saving). */
const NPT_OFFSET = "+05:45";

function validDay(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

/** createdAt filter from ?from=YYYY-MM-DD&to=YYYY-MM-DD, read as Nepal days. */
export function dateRange(searchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const range = {};
  if (validDay(from)) range.$gte = new Date(`${from}T00:00:00.000${NPT_OFFSET}`);
  if (validDay(to)) range.$lte = new Date(`${to}T23:59:59.999${NPT_OFFSET}`);
  return Object.keys(range).length ? range : null;
}

/** Start of today in Nepal, as a Date. */
export function startOfNepalToday() {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${day}T00:00:00.000${NPT_OFFSET}`);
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
