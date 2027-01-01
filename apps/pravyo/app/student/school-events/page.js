import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentEventWorkspace from "@/components/student/StudentEventWorkspace";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "School events", description: "Events your own school organises" };

export default async function SchoolEventsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return <DashboardLayout><StudentEventWorkspace ownSchool /></DashboardLayout>;
}
