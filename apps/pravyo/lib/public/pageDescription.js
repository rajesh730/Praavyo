/** Google shows about this much under a title. */
const LONGEST = 160;
const SHORT = 70;

const oneLine = (text) => String(text || "").replace(/\s+/g, " ").trim();

/** The line under a page's title in Google: its own words, with `more` after them when they say too little. */
export function pageDescription(text, more = "") {
  const own = oneLine(text);
  const joined = own.length >= SHORT ? own : [own && (/[.!?।]$/.test(own) ? own : `${own}.`), oneLine(more)].filter(Boolean).join(" ");
  if (joined.length <= LONGEST) return joined;
  const cut = joined.slice(0, LONGEST - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 100 ? cut.lastIndexOf(" ") : undefined).replace(/[\s,;:.-]+$/, "")}…`;
}

/** Google cuts a long title, so a long one goes without "| Praavyo". */
export function pageTitle(text) {
  const title = oneLine(text);
  return title.length > 50 ? { absolute: title } : title;
}
