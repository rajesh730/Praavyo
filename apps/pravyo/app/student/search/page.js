import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentSearch from "@/components/student/StudentSearch";
import { authOptions } from "@/lib/auth/authOptions";
import { CONNECTIONS_PATH } from "@/lib/chat/followRules";

export const metadata = { title: "Search" };

export default async function StudentSearchPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const q = String((await searchParams)?.q || "").slice(0, 60);
  // Without a school, finding people stands beside followers and following.
  if (session.user.independent) redirect(`${CONNECTIONS_PATH}?tab=find${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  return <DashboardLayout><StudentSearch key={q} start={q} /></DashboardLayout>;
}
