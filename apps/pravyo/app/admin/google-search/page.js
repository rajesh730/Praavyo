import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import GoogleSearchPanel from "@/components/admin/GoogleSearchPanel";
import PageAudit from "@/components/admin/PageAudit";
import { searchTab } from "@/lib/googleSearch/ranges";

export const metadata = {
  title: "Google Search - Admin Panel",
  description: "How people find Praavyo in Google.",
};

export default async function AdminGoogleSearchPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/login");
  }
  const { tab, problem } = await searchParams;
  const chosen = searchTab(tab);
  return (
    <DashboardLayout>
      {chosen === "audit" ? <PageAudit /> : <GoogleSearchPanel key={chosen} tab={chosen} problem={problem} />}
    </DashboardLayout>
  );
}
