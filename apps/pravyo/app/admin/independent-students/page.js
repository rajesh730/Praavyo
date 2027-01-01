import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import SchoolChats from "@/components/chat/SchoolChats";
import ReportedComments from "@/components/social/ReportedComments";
import IndependentStudentsPanel, { SchoolsToApproachPanel } from "@/components/admin/IndependentStudentsPanel";

export const metadata = {
  title: "Independent Students - Admin Panel",
  description: "Students who joined Praavyo without a school.",
};

export default async function AdminIndependentStudentsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  const { tab, school } = await searchParams;
  const only = typeof school === "string" ? school : "";
  return (
    <DashboardLayout>
      {tab === "schools" ? <SchoolsToApproachPanel /> : <div className="space-y-4"><ReportedComments /><SchoolChats praavyo /><IndependentStudentsPanel key={only} school={only} /></div>}
    </DashboardLayout>
  );
}
