import PublicEventsHub from "@/components/public/PublicEventsHub";
import PublicPage from "@/components/public/PublicPage";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";

export const revalidate = 60;

export const metadata = {
  alternates: { canonical: "/events" },
  title: "Events",
  description: "Explore public student competitions, school events, and results",
};

export default async function PublicEventsPage() {
  return (
    <PublicPage active="events">
      <PublicEventsHub initialData={await getPublicEventsHubData()} />
    </PublicPage>
  );
}
