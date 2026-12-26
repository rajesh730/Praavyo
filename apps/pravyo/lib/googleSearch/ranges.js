/** The times the Google Search screen shows, by its `tab`. A bar is a day or a week. */
export const SEARCH_RANGES = {
  week: { label: "7 days", days: 7, bar: "day", before: "the 7 days before" },
  month: { label: "28 days", days: 28, bar: "day", before: "the 28 days before" },
  quarter: { label: "12 weeks", days: 84, bar: "week", before: "the 12 weeks before" },
};

export const searchTab = (value) => (value === "pages" || value === "audit" || Object.hasOwn(SEARCH_RANGES, value) ? value : "month");

/** "Home page", or "/schools" of "https://www.praavyo.com/schools". */
export function pageName(url) {
  if (!URL.canParse(url)) return String(url);
  const { pathname } = new URL(url);
  return pathname === "/" ? "Home page" : pathname;
}
