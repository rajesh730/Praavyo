import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import OrganizerPasswordCard from "@/components/organizer/OrganizerPasswordCard";
import SettingsTabs from "@/components/navigation/SettingsTabs";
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
      <SettingsTabs tabs={TABS} active={active} hrefOf={(id) => `/organizer/settings?tab=${id}`} />
      <div className="max-w-2xl">
        {active === "security" ? <OrganizerPasswordCard /> : <PermissionsSection role="ORGANIZER" className="card p-4" />}
      </div>
    </DashboardLayout>
  );
}
