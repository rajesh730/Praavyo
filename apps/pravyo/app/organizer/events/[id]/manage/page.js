import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { redirect } from "next/navigation";
import EventDetailDashboard from "@/components/events/EventDetailDashboard";

export const metadata = {
  title: "Manage organiser event",
  description: "Manage organiser event participants, rounds, results, and certificates",
};

export default async function OrganizerEventManagementPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  return <EventDetailDashboard />;
}
