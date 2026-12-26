import { cache } from "react";
import Link from "next/link";
import mongoose from "mongoose";
import { CalendarDays, Clock, GraduationCap, MapPin, Users } from "lucide-react";
import connectDB from "@/lib/infrastructure/db";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import { isEventOver } from "@/lib/events/eventPage";
import { getEventPublicStatus, isDatePast } from "@/lib/events/eventUiStatus";
import { eventTimeText } from "@/lib/events/eventWhen";
import { isOpenToIndependents } from "@/lib/events/independentEntry";
import { isSelfSignupOpen } from "@/lib/students/independentStudents";
import { publicOrganisationHref } from "@/lib/public/publicOrganisations";
import { eventData } from "@/lib/public/structuredData";
import { loadOrganizerBrands, organizerBrandFor } from "@/lib/talent/organizerBranding";
import { isRegistrationOpen } from "@pravyo/core/eventWorkflow";
import { publicResultIdentity } from "@pravyo/core/independentStudents";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
import AppDate from "@/components/common/AppDate";
import PublicEventNoticeList from "@/components/events/PublicEventNoticeList";
import PublicFacts from "@/components/public/PublicFacts";
import PublicJoinCard from "@/components/public/PublicJoinCard";
import PublicPage from "@/components/public/PublicPage";
import PublicPageTop from "@/components/public/PublicPageTop";
import PublicResultsTable from "@/components/public/PublicResultsTable";
import StructuredData from "@/components/public/StructuredData";
import PublicSchoolList from "@/components/public/PublicSchoolList";
import EmptyState from "@/components/shared/EmptyState";
import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import EventNotice from "@/models/EventNotice";
import ParticipationRequest from "@/models/ParticipationRequest";
import "@/models/Student";
import "@/models/User";

export const revalidate = 60;

// Prerender nothing at build; cache each visited event page on demand.
export async function generateStaticParams() {
  return [];
}

const PLACEMENT_ORDER = ["WINNER", "RUNNER_UP", "THIRD_PLACE", "FINALIST", "SPECIAL_MENTION", "PARTICIPANT"];
const placed = ({ placement }) => (PLACEMENT_ORDER.indexOf(placement) + 1 || PLACEMENT_ORDER.length + 1);

/** "QUIZ" is "Quiz". */
const typeName = (type) => {
  const text = String(type || "Event").replaceAll("_", " ").toLowerCase();
  return text[0].toUpperCase() + text.slice(1);
};

function serializeEventNotice(notice) {
  return {
    _id: String(notice._id),
    event: notice.event ? String(notice.event) : null,
    round: notice.round ? String(notice.round) : null,
    title: notice.title || "",
    message: notice.message || "",
    type: notice.type || "GENERAL",
    targetAudience: notice.targetAudience || "",
    visibility: notice.visibility || "",
    status: notice.status || "",
    publishedAt: notice.publishedAt ? new Date(notice.publishedAt).toISOString() : null,
    isDeleted: Boolean(notice.isDeleted),
    createdAt: notice.createdAt ? new Date(notice.createdAt).toISOString() : null,
    updatedAt: notice.updatedAt ? new Date(notice.updatedAt).toISOString() : null,
  };
}

const getEventData = cache(async (id) => {
  if (!mongoose.isValidObjectId(id)) return null;
  await connectDB();

  const event = await Event.findOne({
    _id: id,
    visibility: "PUBLIC",
    status: "APPROVED",
    lifecycleStatus: { $ne: "ARCHIVED" },
  })
    .populate("school", "schoolName schoolLocation")
    .lean();

  if (!event) return null;

  const [participationRequests, achievements, eventNotices] = await Promise.all([
    ParticipationRequest.find({
      event: id,
      status: { $in: ["APPROVED", "ENROLLED"] },
    })
      .populate("school", "schoolName schoolLocation")
      .select("school")
      .lean(),
    event.eventScope === "PLATFORM" &&
    event.resultsPublished &&
    event.publicResultsEnabled
      ? Achievement.find({
          event: id,
          isPublic: true,
          ...getActiveCertificateFilter(),
        })
          .sort({ awardedAt: -1 })
          .populate("school", "schoolName")
          .populate("student", "name")
          .lean()
      : [],
    EventNotice.find({
      event: id,
      round: null,
      status: "PUBLISHED",
      visibility: "PUBLIC",
      isDeleted: { $ne: true },
    })
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean(),
  ]);

  const schools = new Map(participationRequests.filter(({ school }) => school?._id).map(({ school }) => [String(school._id), school]));

  const brand = organizerBrandFor(event, await loadOrganizerBrands([event]));

  return {
    event,
    organizerName: brand?.name || "Praavyo",
    organizerHref: brand ? await publicOrganisationHref(brand.id) : "",
    schools: [...schools.values()],
    achievements,
    notices: eventNotices.map(serializeEventNotice),
  };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await getEventData(id);
  if (!data) return { title: "Event not found", robots: { index: false } };
  const title = data.event.title.replace(/\s+/g, " ").trim();
  const description = pageDescription(data.event.description, `${title}: an event for school students in Nepal${data.event.eventScope === "PLATFORM" ? `, held by ${data.organizerName}` : ""}. See the date, who took part and the results.`);
  const path = `/events/${id}`;
  return { title: pageTitle(title), description, alternates: { canonical: path }, openGraph: { title, description, url: path, siteName: "Praavyo", type: "website", images: ["/pravyo-og.png"] } };
}

export default async function PublicEventPage({ params }) {
  const { id } = await params;
  const data = await getEventData(id);

  if (!data) {
    return (
      <PublicPage active="events">
        <EmptyState icon={CalendarDays} title="Event not found" action={<Link href="/events" className="btn btn-secondary">See all events</Link>} />
      </PublicPage>
    );
  }

  const { event, schools, achievements, notices, organizerName, organizerHref } = data;
  const isSchoolEvent = event.eventScope === "SCHOOL";
  const canJoin = isRegistrationOpen(event);
  const time = eventTimeText(event);
  const status = getEventPublicStatus(event);
  const resultsPublic = Boolean(event.resultsPublished && event.publicResultsEnabled);
  const isOver = isEventOver(event) || isDatePast(event.date, { endOfDay: true });
  const studentsCanJoin = canJoin && isOpenToIndependents(event) && (await isSelfSignupOpen());
  const results = [...achievements].sort((a, b) => placed(a) - placed(b)).map((achievement) => {
    const shown = publicResultIdentity(achievement);
    return {
      _id: String(achievement._id),
      studentName: shown.name,
      schoolId: achievement.school?._id ? String(achievement.school._id) : null,
      schoolName: shown.schoolName,
      placement: achievement.placement || "",
      certificateUrl: shown.certificateUrl,
    };
  });

  return (
    <PublicPage active="events">
      <StructuredData data={eventData({ id, event, organizerName, organizerHref })} />
      <article className="card p-4 sm:p-6">
        <PublicPageTop href="/events" label="Events" shareHref={`/events/${event._id}`} title={event.title} />
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={`badge badge-${status.tone}`}>{status.label}</span>
          <span className="badge badge-neutral">{typeName(event.eventType)}</span>
          {String(event.participationFormat).toUpperCase() === "TEAM" && <span className="badge badge-neutral">In teams</span>}
        </div>
        <h1 className="mt-3 break-words">{event.title}</h1>
        {event.description && <p className="mt-2 max-w-3xl whitespace-pre-wrap text-body">{event.description}</p>}
        <PublicFacts
          facts={[
            [CalendarDays, "Date", event.date ? <><AppDate value={event.date} />{time && `, ${time}`}</> : "To be announced"],
            [MapPin, "Place", event.location || event.school?.schoolLocation],
            [GraduationCap, "For", gradeRangeText(event.eligibleGrades)],
            [Clock, "Last day to join", canJoin && event.registrationDeadline && <AppDate value={event.registrationDeadline} />],
            [Users, "Held by", isSchoolEvent ? event.school?.schoolName : organizerHref ? <Link href={organizerHref} className="text-brand-strong underline underline-offset-2">{organizerName}</Link> : organizerName],
          ]}
        />
      </article>

      {canJoin && !isSchoolEvent && (
        <PublicJoinCard
          title="Want to take part?"
          text={`Schools join from Events in their account.${studentsCanJoin ? " A student whose school is not on Praavyo can join alone." : ""}`}
          studentsCanJoin={studentsCanJoin}
        />
      )}
      <PublicEventNoticeList eventId={String(event._id)} initialNotices={notices} />
      {!isSchoolEvent && (resultsPublic || isOver) && <PublicResultsTable achievements={results} resultsPublished={resultsPublic} />}
      {!isSchoolEvent && (
        <PublicSchoolList schools={schools.map((school) => ({ id: String(school._id), name: school.schoolName, location: school.schoolLocation }))} />
      )}
    </PublicPage>
  );
}
