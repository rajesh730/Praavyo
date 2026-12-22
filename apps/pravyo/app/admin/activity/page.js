import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { History as FaHistory } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import PlatformTrackingPanel from "@/components/admin/PlatformTrackingPanel";

export const metadata = {
  title: "Activity & Sign-ins - Admin Panel",
  description: "Track platform activity and every sign-in across Praavyo.",
};

export default async function AdminActivityPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/login");
  }
  const params = (await searchParams) || {};

  return (
    <DashboardLayout>
      <PageHeader
        icon={FaHistory}
        eyebrow="Admin"
        title="Activity & Sign-ins"
        description="Who did what, at which school, and exactly when (Nepal time). Every sign-in, successful or failed, for every account type."
      />
      <PlatformTrackingPanel initialTab={params.tab === "sign-ins" ? "sign-ins" : "activity"} />
    </DashboardLayout>
  );
}
