import { cache } from "react";
import { notFound } from "next/navigation";
import { ArrowUpRight, Globe } from "lucide-react";
import AboutText from "@/components/public/AboutText";
import OrganisationTop from "@/components/public/OrganisationTop";
import PhotoGallery from "@/components/public/PhotoGallery";
import PlaceMap from "@/components/public/PlaceMap";
import { EventRow } from "@/components/public/PublicEventsHub";
import PublicPage from "@/components/public/PublicPage";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import PublicPageTop from "@/components/public/PublicPageTop";
import SocialLinks from "@/components/public/SocialLinks";
import StructuredData from "@/components/public/StructuredData";
import SpecialityTiles from "@/components/public/SpecialityTiles";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";
import { plural } from "@/lib/shared/plural";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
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
  const { name, about, type, place, specialities, coverUrl, logoUrl } = organisation;
  const facts = `${[name, type, place].filter(Boolean).join(", ")}${specialities.length ? `: ${specialities.join(", ")}` : ""}. Events and trainings for students on Praavyo.`;
  const description = pageDescription(about, facts);
  const path = `/organisations/${id}`;
  return { title: pageTitle(name), description, alternates: { canonical: path }, openGraph: { title: name, description, url: path, siteName: "Praavyo", type: "website", images: [coverUrl || logoUrl || "/pravyo-og.png"] } };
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
  const { name, type, place, about, website, logoUrl, specialities, mapUrl, coverUrl, photos, social, events, trainings, winners } = organisation;
  const { url: map } = parseGoogleMapEmbed(mapUrl);
  const hasText = Boolean(about) || specialities.length + photos.length > 0;
  const hasWork = events.length + trainings.length + winners.length > 0;
  return (
    <PublicPage active="organisations">
      <StructuredData data={organisationData(organisation)} />
      <PublicPageTop href="/organisations" label="Organisations" shareHref={`/organisations/${organisation.id}`} title={name} />
      <OrganisationTop name={name} logoUrl={logoUrl} coverUrl={coverUrl} line={[type, place].filter(Boolean).join("\u00a0· ")} below={<SocialLinks pages={social} className="mt-3" />}>
        {website && (
          <a href={website} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-w-0 max-w-full max-sm:w-full">
            <Globe aria-hidden="true" /><span className="truncate">{website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span><ArrowUpRight aria-hidden="true" />
          </a>
        )}
      </OrganisationTop>
      <div className={`grid gap-4 ${map && (hasText || hasWork) ? "lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]" : ""}`}>
        {hasText && (
          <div className="min-w-0 space-y-4">
            {about && (
              <section className="card p-4 sm:p-5">
                <h2 className="mb-2">About</h2>
                <AboutText text={about} />
              </section>
            )}
            <SpecialityTiles names={specialities} />
            {photos.length > 0 && <section className="card p-4 sm:p-5"><h2 className="mb-3">Photos</h2><PhotoGallery photos={photos} name={name} /></section>}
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
