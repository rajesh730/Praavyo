import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentSearch from "@/components/student/StudentSearch";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "Search" };

export default async function StudentSearchPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const q = String((await searchParams)?.q || "").slice(0, 60);
  return <DashboardLayout><StudentSearch key={q} start={q} alone={Boolean(session.user.independent)} /></DashboardLayout>;
}
