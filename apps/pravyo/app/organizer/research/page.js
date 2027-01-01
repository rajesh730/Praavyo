import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TopicDesk from "@/components/khoj/TopicDesk";

export const metadata = { title: "Research topics" };

export default async function OrganizerResearchPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  return (
    <DashboardLayout>
      <TopicDesk role="ORGANIZER" heading="Research topics" />
    </DashboardLayout>
  );
}
