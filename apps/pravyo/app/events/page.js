import PublicSiteNav from "@/components/public/PublicSiteNav";
import PublicEventsHub from "@/components/public/PublicEventsHub";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";

export const revalidate = 60;

export const metadata = {
  title: "Events",
  description: "Explore public student competitions, school events, and results",
};

export default async function PublicEventsPage() {
  const initialData = await getPublicEventsHubData();

  return (
    <main className="min-h-screen bg-surface-2 text-ink">
      <PublicSiteNav active="events" />
      <PublicEventsHub initialData={initialData} />
    </main>
  );
}
