const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.praavyo.com";
const absolute = (path) => (path ? new URL(path, siteUrl).toString() : undefined);
const webOnly = (urls) => urls.filter((url) => /^https?:\/\//i.test(url || ""));

const trail = (...steps) => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(([name, path], at) => ({ "@type": "ListItem", position: at + 1, name, item: absolute(path) })),
});
const graph = (...things) => ({ "@context": "https://schema.org", "@graph": things });

/** What Google reads of a school: only what its page shows to everyone. */
export function schoolData(school) {
  const path = `/schools/${school.id}`;
  const { phone, email, website, pages } = school.contact;
  const pagesOnTheWeb = webOnly([website, ...Object.values(pages)]);
  return graph({
    "@type": "School",
    "@id": absolute(path),
    name: school.name,
    url: absolute(path),
    description: school.tagline || school.story.slice(0, 300) || undefined,
    logo: absolute(school.logoUrl),
    image: absolute(school.bannerUrl || school.logoUrl),
    telephone: phone || undefined,
    email: email || undefined,
    address: school.address || school.place ? { "@type": "PostalAddress", streetAddress: school.address || school.place, addressCountry: "NP" } : undefined,
    sameAs: pagesOnTheWeb.length ? pagesOnTheWeb : undefined,
  }, trail(["Schools", "/schools"], [school.name, path]));
}

export function organisationData(organisation) {
  const path = `/organisations/${organisation.id}`;
  return graph({
    "@type": "Organization",
    "@id": absolute(path),
    name: organisation.name,
    url: absolute(path),
    description: organisation.about.slice(0, 300) || undefined,
    logo: absolute(organisation.logoUrl),
    knowsAbout: organisation.specialities.length ? organisation.specialities : undefined,
    address: organisation.place ? { "@type": "PostalAddress", streetAddress: organisation.place, addressCountry: "NP" } : undefined,
    image: absolute(organisation.coverUrl),
    sameAs: webOnly([organisation.website, ...Object.values(organisation.social || {})]).slice(0, 5),
  }, trail(["Organisations", "/organisations"], [organisation.name, path]));
}

/** Google asks for a place: an event without one is told by its trail only. */
export function eventData({ id, event, organizerName, organizerHref }) {
  const path = `/events/${id}`;
  const steps = trail(["Events", "/events"], [event.title, path]);
  if (!event.location) return graph(steps);
  return graph({
    "@type": "Event",
    name: event.title,
    url: absolute(path),
    description: String(event.description || "").slice(0, 300) || undefined,
    startDate: new Date(event.date).toISOString().slice(0, 10),
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: event.location, address: { "@type": "PostalAddress", streetAddress: event.location, addressCountry: "NP" } },
    organizer: { "@type": "Organization", name: organizerName, url: absolute(organizerHref || "/") },
  }, steps);
}

/** A student's writing: the names its page shows, no more. */
export function writingData({ article, writerHref, school }) {
  const path = `/writings/${article.id}`;
  return graph({
    "@type": "Article",
    headline: article.title.slice(0, 110),
    url: absolute(path),
    mainEntityOfPage: absolute(path),
    datePublished: article.publishedAt,
    image: absolute(article.coverImage?.url),
    inLanguage: /[\u0900-\u097F]/.test(article.title) ? "ne" : "en",
    author: article.authorStudent?.name ? { "@type": "Person", name: article.authorStudent.name, url: absolute(writerHref) } : undefined,
    publisher: { "@type": "Organization", name: school?.name || "Praavyo", url: absolute(school ? `/schools/${school.id}` : "/") },
  }, trail(["Student Voices", "/student-voices"], [article.title, path]));
}

/** The schools in the order a visitor sees them. */
export const schoolListData = (schools) => graph({
  "@type": "ItemList",
  itemListElement: schools.map(({ id, name }, at) => ({ "@type": "ListItem", position: at + 1, name, url: absolute(`/schools/${id}`) })),
});

export const siteData = () => graph({ "@type": "Organization", "@id": absolute("/#praavyo"), name: "Praavyo", url: absolute("/"), logo: absolute("/pravyo-icon.png") }, { "@type": "WebSite", name: "Praavyo", url: absolute("/") });
