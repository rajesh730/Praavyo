import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import OrganizerPasswordCard from "@/components/organizer/OrganizerPasswordCard";
import PageHeader from "@/components/ui/PageHeader";

export const metadata = { title: "Settings" };

const TABS = [["security", "Security"], ["notifications", "Notifications"]];

/** How the account works. What schools see is in My Profile. */
export default async function OrganizerSettingsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  const asked = (await searchParams)?.tab;
  const active = TABS.some(([id]) => id === asked) ? asked : "security";

  return (
    <DashboardLayout>
      <PageHeader title="Settings" />
      <nav aria-label="Settings" className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {TABS.map(([id, label]) => (
          <Link key={id} href={`/organizer/settings?tab=${id}`} aria-current={active === id ? "page" : undefined} className={`btn ${active === id ? "btn-primary" : "btn-secondary"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="max-w-2xl">
        {active === "security" ? <OrganizerPasswordCard /> : <PermissionsSection role="ORGANIZER" className="card p-4" />}
      </div>
    </DashboardLayout>
  );
}
