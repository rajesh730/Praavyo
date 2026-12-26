/**
 * Why Google has a page or not, in the owner's words, by the sentence Google
 * gives (`coverageState`). `fix`: someone has to do something. Without it,
 * Google only needs time.
 */
const REASONS = [
  [/unknown to google/i, { name: "unknown", title: "Google has not found it yet", why: "Google has never seen this address.", todo: "Wait some days: Google finds it through the sitemap. For an important page, ask Google to visit it." }],
  [/^discovered/i, { name: "waiting", title: "Google knows it, but has not visited yet", why: "The page is in Google's queue.", todo: "Wait: it can take some weeks for a new site. For an important page, ask Google to visit it." }],
  [/^crawled/i, { name: "refused", fix: true, title: "Google visited it, but did not keep it", why: "Google found too little on it, or something too much like another page.", todo: "Add more text, facts or photos of its own, then ask Google to visit again." }],
  [/soft 404/i, { name: "empty", fix: true, title: "The page looks empty", why: "Google opened it and found nothing to read.", todo: "Put something on the page, such as an event. Then ask Google to visit again." }],
  [/not found|404/i, { name: "missing", fix: true, title: "The page did not open", why: "Google was told that the page does not exist.", todo: "See if it opens now. If not, Praavyo has to repair it." }],
  [/server error|5xx/i, { name: "broken", fix: true, title: "Praavyo gave an error", why: "The page was broken when Google came.", todo: "See if it opens now. If not, Praavyo has to repair it." }],
  [/^(?!indexed).*robots\.txt/i, { name: "closed", fix: true, title: "Our own rules keep Google out", why: "The robots.txt file told Google not to read the page.", todo: "If the audit finds nothing wrong, it is already repaired and Google will see that on its next visit." }],
  [/noindex/i, { name: "hidden", fix: true, title: "The page tells Google to stay away", why: "The page has a “noindex” mark.", todo: "Praavyo has to remove the mark, or take the page out of the sitemap." }],
  [/duplicate|alternate/i, { name: "copy", fix: true, title: "Google sees it as a copy", why: "Google shows another page instead of this one.", todo: "Give the page its own text and title." }],
  [/redirect/i, { name: "moved", fix: true, title: "The page sends visitors elsewhere", why: "Google follows it to another address.", todo: "Praavyo has to take the old address out of the sitemap." }],
  [/unauthorized|forbidden|40\d|4xx|blocked/i, { name: "locked", fix: true, title: "Google was not let in", why: "The page asked Google to sign in, or refused it.", todo: "Praavyo has to open the page to everyone." }],
];
const OTHER = { name: "other", fix: true, title: "Google gives another reason", why: "", todo: "Open the page in Search Console to read more." };

export const reasonOf = (words) => REASONS.find(([pattern]) => pattern.test(words || ""))?.[1] || OTHER;

/** Pages by where they stand: `{ found, missing, waiting, groups: [{ name, title, why, todo, fix, pages }] }`, what needs work first. */
export function indexReport(pages) {
  const asked = pages.filter(({ google }) => google);
  const groups = new Map();
  for (const page of asked.filter(({ google }) => !google.found)) {
    const reason = reasonOf(page.google.words);
    groups.set(reason.name, { ...reason, pages: [...(groups.get(reason.name)?.pages || []), page] });
  }
  return {
    found: asked.filter(({ google }) => google.found),
    missing: asked.filter(({ google }) => !google.found).length,
    unasked: pages.length - asked.length,
    groups: [...groups.values()].sort((a, b) => Number(Boolean(b.fix)) - Number(Boolean(a.fix)) || b.pages.length - a.pages.length),
  };
}
