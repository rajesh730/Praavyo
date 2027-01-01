import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import KhojTabs from "@/components/khoj/KhojTabs";
import ResearchHome from "@/components/khoj/ResearchHome";

export const metadata = { title: "Research" };

export default async function StudentResearchPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <KhojTabs active="research" />
      <ResearchHome />
    </DashboardLayout>
  );
}
