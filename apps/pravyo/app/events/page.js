import PublicEventsHub from "@/components/public/PublicEventsHub";
import PublicPage from "@/components/public/PublicPage";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";

export const revalidate = 60;

export const metadata = {
  alternates: { canonical: "/events" },
  title: "Events",
  description: "Competitions and events for school students in Nepal: what is coming next, who can take part, and the results.",
};

export default async function PublicEventsPage() {
  return (
    <PublicPage active="events">
      <PublicEventsHub initialData={await getPublicEventsHubData()} />
    </PublicPage>
  );
}
