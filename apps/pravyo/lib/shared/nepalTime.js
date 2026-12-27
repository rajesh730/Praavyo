/**
 * Exact moments for staff screens, always in Nepal time whatever the viewer's
 * device clock says: "Sun, Dec 13, 2026, 3:45 PM NPT".
 */
export function formatNepalDateTime(value, { weekday = true } = {}) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "N/A";
  return `${date.toLocaleString("en-US", {
    timeZone: "Asia/Kathmandu",
    ...(weekday ? { weekday: "short" } : {}),
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })} NPT`;
}

/** The day a moment falls on in Nepal, as "2026-12-26". */
export function nepalDay(value = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}

/** The hour of the day in Nepal, 0 to 23. */
export function nepalHour(value = new Date()) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", hourCycle: "h23" }).format(new Date(value)));
}

/** "just now", "12 min ago", "3 hr ago", "5 days ago". Empty for a bad value. */
export function formatTimeAgo(value, now = Date.now()) {
  const time = value ? new Date(value).getTime() : NaN;
  if (Number.isNaN(time)) return "";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
