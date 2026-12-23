import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import SuperAdminSettingsManager from "@/components/settings/SuperAdminSettingsManager";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Platform Settings - Admin Panel",
  description: "Manage platform-wide defaults, governance, and operational policy.",
};

export default async function AdminSettingsPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "SUPER_ADMIN") {
    redirect("/");
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-5">
          <h1>Settings</h1>
        </div>

        <SuperAdminSettingsManager />
      </div>
    </DashboardLayout>
  );
}
