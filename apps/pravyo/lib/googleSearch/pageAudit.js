/**
 * What the Audit tab checks on every public page: `first` is what can keep a
 * page out of Google, the rest makes it show better there.
 */
export const PROBLEMS = {
  closed: { first: true, title: "The page does not open", fix: "Praavyo has to repair these pages." },
  hidden: { first: true, title: "The page tells Google to stay away", fix: "Praavyo has to allow Google on these pages, or take them out of the sitemap." },
  copy: { first: true, title: "The page does not give its own address", fix: "Praavyo has to add the address, or Google may see a copy of another page." },
  untitled: { first: true, title: "No title of its own", fix: "Give the page a name that says what it is." },
  sameTitle: { title: "The same title as another page", fix: "Use a different name for each page." },
  longTitle: { title: "Title too long", fix: "Google cuts it after about 60 letters. The most important words should come first." },
  thinAbout: { title: "Too little text under the title in Google", fix: "Write a longer introduction: one or two full sentences." },
  sameAbout: { title: "The same introduction as another page", fix: "Two pages begin with the same text. Check that one is not a copy of the other." },
  alone: { title: "No other page links to it", fix: "Google finds a page more easily, and trusts it more, when other pages link to it." },
  extras: { title: "No facts for Google", fix: "Praavyo has to add the facts that Google reads, such as the kind of page and its name." },
  heading: { title: "No main heading", fix: "Praavyo has to add a heading to these pages." },
  picture: { title: "No picture when the page is shared", fix: "Add a cover photo or a logo." },
  unnamed: { title: "Pictures without a description", fix: "Praavyo has to describe these pictures in words." },
  thin: { title: "Very little to read", fix: "Pages with more facts and text are found more often. Add an introduction, photos, events or writing." },
  slow: { title: "Slow to open", fix: "It took more than 3 seconds. Check again later, because the first visit after a quiet time is slower." },
};

const decode = (text) => text.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attribute = (tag, name) => { const found = tag?.match(new RegExp(`\\s${name}="([^"]*)"`)); return found ? decode(found[1]) : ""; };
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) || [];
const meta = (html, name) => attribute(tags(html, "meta").find((tag) => attribute(tag, "name") === name || attribute(tag, "property") === name), "content");
const sameAddress = (one, other) => one.replace(/\/$/, "") === other.replace(/\/$/, "");
/** Forms and rules are short or plain on purpose. */
const HAS_CONTENT = /^\/(schools|events|writings|organisations|students|trainings)\/./;

/** The other pages of Praavyo that a page links to: "/schools". */
const linksOf = (html) => [...new Set(tags(html, "a").map((tag) => attribute(tag, "href")).filter((href) => /^\/(?![/_]|api\/)/.test(href)).map((href) => href.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1") || "/"))].slice(0, 100);
const factsRead = (html) => [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].some(([, text]) => { try { return Boolean(JSON.parse(text)); } catch { return false; } });

/** One page as a search engine receives it. */
export function auditPage({ url, status, ms, html }) {
  if (status !== 200) return { url, title: "", about: "", ms, links: [], problems: ["closed"] };
  const title = decode(html.match(/<title>([^<]*)/)?.[1] || "").trim();
  const about = meta(html, "description");
  const address = attribute(tags(html, "link").find((tag) => attribute(tag, "rel") === "canonical"), "href");
  const body = html.slice(html.indexOf("<body")).replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, "");
  const words = (body.match(/<main[\s\S]*<\/main>/)?.[0] || body).replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;
  const path = new URL(url).pathname;
  const problems = {
    hidden: /noindex/.test(meta(html, "robots")),
    copy: !address || !sameAddress(address, url),
    untitled: !title || (title === "Praavyo"),
    longTitle: title.length > 70,
    thinAbout: about.length < 50,
    extras: HAS_CONTENT.test(path) && !path.startsWith("/students/") && !path.startsWith("/trainings/") && !factsRead(html),
    heading: !/<h1\b/.test(body),
    picture: !meta(html, "og:image"),
    unnamed: tags(body, "img").some((tag) => !/\salt=/.test(tag)),
    thin: HAS_CONTENT.test(path) && words < 80,
    slow: ms > 3000,
  };
  return { url, title: title.replace(/ \| Praavyo$/, ""), about, ms, links: linksOf(body), problems: Object.keys(problems).filter((name) => problems[name]) };
}

/** Adds what only shows beside the other pages, and groups by problem: [{ name, first, title, fix, pages }]. */
export function auditReport(pages) {
  const times = (key) => pages.reduce((count, page) => count.set(page[key], (count.get(page[key]) || 0) + 1), new Map());
  const [titles, abouts] = [times("title"), times("about")];
  const checked = pages.map((page) => ({
    ...page,
    problems: [
      ...page.problems,
      ...(page.title && !page.problems.includes("untitled") && titles.get(page.title) > 1 ? ["sameTitle"] : []),
      ...(page.alone ? ["alone"] : []),
      ...(page.about && abouts.get(page.about) > 1 ? ["sameAbout"] : []),
    ],
  }));
  const groups = Object.entries(PROBLEMS)
    .map(([name, problem]) => ({ name, first: false, ...problem, pages: checked.filter(({ problems }) => problems.includes(name)) }));
  return {
    good: checked.filter(({ problems }) => !problems.length).length,
    problems: groups.filter(({ pages: found }) => found.length),
    passed: groups.filter(({ pages: found }) => !found.length).length,
    checks: groups.length,
  };
}
