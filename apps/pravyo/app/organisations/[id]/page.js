import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowUpRight, Globe } from "lucide-react";
import FeatherBanner from "@/components/public/FeatherBanner";
import PlaceMap from "@/components/public/PlaceMap";
import { EventRow } from "@/components/public/PublicEventsHub";
import PublicPage from "@/components/public/PublicPage";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import PublicPageTop from "@/components/public/PublicPageTop";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import StructuredData from "@/components/public/StructuredData";
import SpecialityTiles from "@/components/public/SpecialityTiles";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";
import { plural } from "@/lib/shared/plural";
import { inOrder } from "@/lib/public/eventOrder";
import { organisationData } from "@/lib/public/structuredData";
import { getPublicOrganisation } from "@/lib/public/publicOrganisations";

export const revalidate = 60;

// Prerender nothing at build; cache each visited organisation on demand.
export async function generateStaticParams() {
  return [];
}

const getOrganisation = cache(getPublicOrganisation);

export async function generateMetadata({ params }) {
  const { id } = await params;
  const organisation = await getOrganisation(id);
  if (!organisation) return { title: "Organisation not found" };
  return { title: organisation.name, description: organisation.about.slice(0, 160) || `${organisation.name} on Praavyo.`, alternates: { canonical: `/organisations/${id}` } };
}

/** A training has no page of its own, so it is not a link. */
function TrainingLine({ training: { title, audience, grades, duration, schoolCount } }) {
  const who = audience === "TEACHERS" ? "Teachers" : ["Students", gradeRangeText(grades)].filter(Boolean).join(", ");
  return (
    <li className="px-4 py-3">
      <span className="block break-words font-semibold text-ink">{title}</span>
      <span className="block text-sm text-muted">{[who, duration, schoolCount > 0 && plural(schoolCount, "school")].filter(Boolean).join("\u00a0· ")}</span>
    </li>
  );
}

export default async function OrganisationPage({ params }) {
  const { id } = await params;
  const organisation = await getOrganisation(id);
  if (!organisation) notFound();
  const { name, type, place, about, website, logoUrl, specialities, mapUrl, events, trainings, winners } = organisation;
  const { url: map } = parseGoogleMapEmbed(mapUrl);
  const hasWork = events.length + trainings.length + winners.length > 0;
  return (
    <PublicPage active="organisations">
      <StructuredData data={organisationData(organisation)} />
      <PublicPageTop href="/organisations" label="Organisations" shareHref={`/organisations/${organisation.id}`} title={name} />
      <section className="card overflow-hidden">
        <FeatherBanner className="h-24 sm:h-40" />
        <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          <SchoolLogoMark imageUrl={logoUrl} name={name} className="relative -mt-12 h-24 w-24 sm:-mt-16 sm:h-32 sm:w-32" shapeClassName="rounded-card" />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <h1 className="break-words">{name}</h1>
              <p className="mt-1 text-muted">{[type, place].filter(Boolean).join("\u00a0· ")}</p>
            </div>
            {website && (
              <a href={website} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-w-0 max-w-full max-sm:w-full">
                <Globe aria-hidden="true" /><span className="truncate">{website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span><ArrowUpRight aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
      <div className={`grid gap-4 ${map && (about || specialities.length > 0 || hasWork) ? "lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]" : ""}`}>
        {(about || specialities.length > 0) && (
          <div className="min-w-0 space-y-4">
            {about && (
              <section className="card p-4 sm:p-5">
                <h2 className="mb-2">About</h2>
                <div className="space-y-3 text-body">
                  {about.split(/\n\s*\n/).map((part, at) => <p key={at} className={`whitespace-pre-line break-words ${at === 0 ? "text-lg text-ink" : ""}`}>{part}</p>)}
                </div>
              </section>
            )}
            <SpecialityTiles names={specialities} />
          </div>
        )}
        {map && (
          <section className="card min-w-0 self-start p-4 sm:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <h2 className="mb-3">Location</h2>
            <PlaceMap mapUrl={map} name={name} address={place} mapClassName="h-64 lg:h-80" />
          </section>
        )}
        {hasWork && (
          <div className="min-w-0 space-y-4">
          {events.length > 0 && (
            <section>
              <h2 className="mb-2">Events</h2>
              <ul className="list m-0 list-none divide-y divide-line p-0">{inOrder(events).map((event) => <EventRow key={event.id} event={{ ...event, organizerName: "" }} />)}</ul>
            </section>
          )}
          {trainings.length > 0 && (
            <section>
              <h2 className="mb-2">Trainings</h2>
              <ul className="card m-0 list-none divide-y divide-line p-0">{trainings.map((training) => <TrainingLine key={training.id} training={training} />)}</ul>
            </section>
          )}
          {winners.length > 0 && (
            <section>
              <h2 className="mb-2">Winners</h2>
              <div className="card p-4"><PublicPeopleList searchLabel="Search name, school or event" people={winners} /></div>
            </section>
          )}
          </div>
        )}
      </div>
    </PublicPage>
  );
}
