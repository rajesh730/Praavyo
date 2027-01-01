import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import ResearchTopic from "@/components/khoj/ResearchTopic";

export const metadata = { title: "Research topic" };

export default async function StudentResearchTopicPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <ResearchTopic id={(await params).id} />
    </DashboardLayout>
  );
}
