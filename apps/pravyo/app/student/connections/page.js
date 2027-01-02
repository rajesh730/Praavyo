import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import Connections from "@/components/connections/Connections";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { authOptions } from "@/lib/auth/authOptions";

export const metadata = { title: "Connections" };
const TABS = ["new", "followers", "following", "find"];

/** For students without a school; the others have the search. */
export default async function ConnectionsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  if (!session.user.independent) redirect("/student/search");
  const { tab, q } = await searchParams;
  return <DashboardLayout><Connections tab={TABS.includes(tab) ? tab : "new"} start={String(q || "").slice(0, 60)} /></DashboardLayout>;
}
