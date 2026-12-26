import Link from "next/link";
import { Trophy } from "lucide-react";
import PublicPage from "@/components/public/PublicPage";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { getWinners } from "@/lib/public/publicWinners";

export const revalidate = 60;

export const metadata = {
  alternates: { canonical: "/winners" },
  title: "Winners",
  description: "Students and schools in Nepal who won competitions on Praavyo, with their places and certificates.",
};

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
