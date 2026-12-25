import Link from "next/link";
import { Trophy } from "lucide-react";
import connectDB from "@/lib/infrastructure/db";
import { getActiveCertificateFilter, isPrize, ONLY_PRIZES } from "@/lib/events/certificates";
import { formatPlacement } from "@/lib/shared/displayFormat";
import { publicResultIdentity } from "@pravyo/core/independentStudents";
import PublicPage from "@/components/public/PublicPage";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import Achievement from "@/models/Achievement";
import Event from "@/models/Event";
import "@/models/Student";
import "@/models/User";

export const revalidate = 60;

export const metadata = {
  title: "Winners",
  description: "Public Praavyo winners, certificates, and school achievements.",
};

/** The latest prizes of events whose results are public. Taking part is no prize. */
async function getWinners() {
  await connectDB();
  const events = await Event.find({ eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true })
    .select("title visibility lifecycleStatus")
    .lean();
  const eventOf = new Map(events.map((event) => [String(event._id), event]));
  const awards = await Achievement.find({
    isPublic: true,
    ...getActiveCertificateFilter(),
    event: { $in: events.map(({ _id }) => _id) },
    ...ONLY_PRIZES,
  })
    .select("event placement certificateUrl certificateRecipientName")
    .sort({ awardedAt: -1, createdAt: -1 })
    .limit(100)
    .populate("student", "name grade")
    .populate("school", "schoolName")
    .lean();

  return awards.filter((award) => isPrize(award) && eventOf.has(String(award.event))).map((award) => {
    const shown = publicResultIdentity(award);
    const event = eventOf.get(String(award.event));
    // An event that was put away has no page any more, but its winners stay.
    const isOpen = event.visibility === "PUBLIC" && event.lifecycleStatus !== "ARCHIVED";
    return {
      id: String(award._id),
      name: shown.name,
      prize: formatPlacement(award.placement),
      schoolId: award.school?._id ? String(award.school._id) : "",
      schoolName: shown.schoolName,
      grade: award.school ? award.student?.grade || "" : "",
      url: shown.certificateUrl,
      event: { title: event.title, href: isOpen ? `/events/${event._id}` : "" },
    };
  });
}

export default async function WinnersPage() {
  const winners = await getWinners();
  return (
    <PublicPage active="winners">
      <PageHeader title="Winners" />
      {winners.length === 0
        ? <EmptyState icon={Trophy} title="No winners yet" action={<Link href="/events" className="btn btn-secondary">See events</Link>} />
        : <section className="card p-4"><PublicPeopleList searchLabel="Search name, school or event" people={winners} /></section>}
    </PublicPage>
  );
}
