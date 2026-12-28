import Link from "next/link";
import DeskFeed from "@/components/desk/DeskFeed";
import FreeTrainingNotice from "@/components/freeTraining/FreeTrainingNotice";
import KhojWallCard from "@/components/khoj/KhojWallCard";
import HomeScrollMemory from "@/components/public/HomeScrollMemory";
import HomepageHeroCarousel from "@/components/public/HomepageHeroCarousel";
import { EventRow } from "@/components/public/PublicEventsHub";
import { OrganisationsCard, OrganisationsRow } from "@/components/public/Organisations";
import PublicPage from "@/components/public/PublicPage";
import SchoolStories from "@/components/public/SchoolStories";
import StarStudents, { hasStars } from "@/components/public/StarStudents";
import StructuredData from "@/components/public/StructuredData";
import EmptyState from "@/components/shared/EmptyState";
import { IssueCard } from "@/components/writing/MagazineIssue";
import WritingCard from "@/components/writing/WritingCard";
import { khojCard } from "@/lib/khoj/words";
import { getPublicHome } from "@/lib/public/publicHome";
import { siteData } from "@/lib/public/structuredData";

// Public content can be served immediately from the route cache. The proxy
// handles authenticated-user redirects without making the homepage dynamic.
export const revalidate = 60;

export const metadata = {
  alternates: { canonical: "/" },
  title: { absolute: "Praavyo: school results, events and student writing in Nepal" },
  description: "Praavyo connects schools, teachers, students and parents in Nepal: exam results, notices, events, certificates and students' own writing in one place.",
};

function Part({ title, href, className, children }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2>{title}</h2>
        <Link href={href} className="inline-flex min-h-10 items-center text-sm font-semibold text-brand-strong">See all</Link>
      </div>
      {children}
    </section>
  );
}

export default async function Home() {
  const { stories, feed, events, schools, stars, organisations, desk } = await getPublicHome();
  const camp = await khojCard().catch(() => null);
  const beside = events.length > 0 || hasStars(stars);
  return (
    <PublicPage active="home" beside={<OrganisationsCard {...organisations} />}>
      <StructuredData data={siteData()} />
      <HomeScrollMemory />
      <h1 className="sr-only">Praavyo: student writing, events and schools</h1>
      <FreeTrainingNotice />
      <KhojWallCard camp={camp} className="mb-3" />
      {/* A phone reads one column: the schools, Praavyo Desk, Star Students, the featured writing, the events, all
          writing. On a computer the events and Star Students stand beside the writing, which scrolls in
          its own column; without them there is one column in the middle. */}
      <div className={`grid gap-5 ${beside ? "lg:grid-cols-[minmax(0,1fr)_20rem]" : "lg:mx-auto lg:max-w-4xl"}`}>
        <div id="home-feed-scroll" className={`contents lg:block lg:space-y-5 ${beside ? "lg:max-h-[calc(100vh-5.75rem)] lg:overflow-y-auto lg:overscroll-contain" : ""}`}>
          {schools.length > 0 && <div className="min-w-0 max-lg:order-first"><SchoolStories schools={schools} /></div>}
          {desk.length > 0 && <div className="min-w-0 max-lg:order-first"><DeskFeed posts={desk} /></div>}
          {stories.length > 0 && <div className="min-w-0 max-lg:order-1"><HomepageHeroCarousel stories={stories} /></div>}
          {feed.length > 0 && (
            <Part title="Student writing" href="/student-voices" className="max-lg:order-3">
              <div className="grid gap-3">
                {feed.map((item) => (item.isMagazine
                  ? <IssueCard key={item.id} issue={item} href={`/magazines/${item.id}`} />
                  : <WritingCard key={item.id} article={item} href={`/writings/${item.id}`} />))}
              </div>
            </Part>
          )}
          {stories.length + feed.length === 0 && (
            <div className="min-w-0 max-lg:order-3"><EmptyState title="No student writing yet" action={<Link href="/schools" className="btn btn-secondary">See the schools</Link>} /></div>
          )}
          {/* On a wide computer these stand under the menu instead. */}
          {organisations.shown.length > 0 && <div className="min-w-0 max-lg:order-4 xl:hidden"><OrganisationsRow {...organisations} /></div>}
        </div>
        {beside && (
          <aside className="contents lg:block">
            <div className="contents lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:space-y-5 lg:overflow-y-auto">
              {events.length > 0 && (
                <Part title="Next events" href="/events" className="max-lg:order-2">
                  <ul className="list m-0 list-none divide-y divide-line p-0">{events.map((event) => <EventRow key={event.id} event={event} />)}</ul>
                </Part>
              )}
              {/* After the schools: both stand first, in the order they are written here. */}
              {hasStars(stars) && <div className="min-w-0 max-lg:order-first"><StarStudents stars={stars} /></div>}
            </div>
          </aside>
        )}
      </div>
    </PublicPage>
  );
}
