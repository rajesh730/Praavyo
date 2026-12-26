import { notFound } from "next/navigation";
import { CalendarDays, GraduationCap, Presentation, UserRound, Users } from "lucide-react";
import ExpandableStoryText from "@/components/public/ExpandableStoryText";
import PublicFacts from "@/components/public/PublicFacts";
import PublicPage from "@/components/public/PublicPage";
import PublicPageTop from "@/components/public/PublicPageTop";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import SchoolContact from "@/components/public/SchoolContact";
import SchoolForms from "@/components/public/SchoolForms";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import StructuredData from "@/components/public/StructuredData";
import { IssueCard } from "@/components/writing/MagazineIssue";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
import { getPublicSchoolPage } from "@/lib/public/publicSchoolPage";
import { schoolData } from "@/lib/public/structuredData";

export const revalidate = 60;

// Prerender nothing at build; cache each visited school page on demand.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const school = await getPublicSchoolPage(id);
  if (!school) return { title: "School not found" };
  // People search for a school with its place: "Green Villege Bhaktapur".
  const title = [school.name.replace(/\s+/g, " ").trim(), school.place].filter(Boolean).join(", ");
  const facts = `${title}, Nepal: ${[gradeRangeText(school.grades), "admission, events, results and students' writing"].filter(Boolean).join(", ")}.`;
  const description = pageDescription(school.tagline || school.story, facts);
  const path = `/schools/${school.id}`;
  const image = school.bannerUrl || school.logoUrl;
  return { title: pageTitle(title), description, alternates: { canonical: path }, openGraph: { title, description, url: path, siteName: "Praavyo", type: "website", images: [image || "/pravyo-og.png"] } };
}

export default async function PublicSchoolPage({ params }) {
  const { id } = await params;
  const school = await getPublicSchoolPage(id);
  if (!school) notFound();

  const { story, prizes, magazines } = school;
  const facts = [
    [GraduationCap, "Grades", gradeRangeText(school.grades)],
    [Users, "Students", school.students],
    [Presentation, "Teachers", school.teachers],
    [UserRound, "Principal", school.principal],
    [CalendarDays, "Established", school.established],
  ].filter(([, , value]) => value);
  const hasNews = Boolean(story || prizes.length || magazines.length);

  return (
    <PublicPage active="schools">
      <StructuredData data={schoolData(school)} />
      <PublicPageTop href="/schools" label="Schools" shareHref={`/schools/${school.id}`} title={school.name} />
      <section className="card overflow-hidden">
        {school.bannerUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={school.bannerUrl} alt="" className="h-32 w-full object-cover sm:h-52" />
          : <div className="surface-brand h-16 sm:h-24" />}
        <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          <SchoolLogoMark imageUrl={school.logoUrl} name={school.name} className="relative -mt-9 h-[4.5rem] w-[4.5rem] shadow-card sm:-mt-12 sm:h-24 sm:w-24" shapeClassName="rounded-card" />
          <h1 className="mt-3 break-words">{school.name}</h1>
          {school.place && <p className="mt-0.5 text-sm text-muted">{school.place}</p>}
          {school.tagline && <p className="mt-2 max-w-3xl text-body">{school.tagline}</p>}
          {school.motto && <p className="mt-1 max-w-3xl italic text-muted">“{school.motto}”</p>}
          <div className="mt-4"><SchoolForms school={{ id: school.id, name: school.name }} grades={school.grades} admission={school.admission} /></div>
        </div>
      </section>

      {/* A phone reads one column: about it, at a glance, how to reach it, then its news. */}
      <div className={`grid gap-4 ${hasNews ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
        {hasNews && (
          <div className="contents lg:block lg:space-y-4">
            {story && (
              <section className="card min-w-0 p-4 max-lg:order-1 sm:p-5">
                <h2 className="mb-2">About</h2>
                <ExpandableStoryText text={story} limit={60} />
              </section>
            )}
            {prizes.length > 0 && (
              <section id="achievements" className="card min-w-0 scroll-mt-20 p-4 max-lg:order-3 sm:p-5">
                <h2 className="mb-1">Achievements</h2>
                <PublicPeopleList people={prizes} searchLabel="Search achievements" oneSchool />
              </section>
            )}
            {magazines.length > 0 && (
              <section id="writings" className="min-w-0 scroll-mt-20 max-lg:order-4">
                <h2 className="mb-2">School magazine</h2>
                <div className="grid gap-3 sm:grid-cols-2">{magazines.map((issue) => <IssueCard key={issue.id} issue={issue} href={`/magazines/${issue.id}`} />)}</div>
              </section>
            )}
          </div>
        )}
        <div className="min-w-0 space-y-4 max-lg:order-2">
          {facts.length > 0 && (
            <section className="card p-4">
              <h2>At a glance</h2>
              <PublicFacts facts={facts} />
            </section>
          )}
          <SchoolContact school={school} />
        </div>
      </div>
    </PublicPage>
  );
}
