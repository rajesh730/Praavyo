import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import { TRACKING } from "@/lib/admin/tracking";
import DashboardLayout from "@/components/layout/DashboardLayout";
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
  const { tab, school } = await searchParams;
  const kind = Object.hasOwn(TRACKING, tab) ? tab : "activity";

  return (
    <DashboardLayout>
      <PlatformTrackingPanel key={`${kind}:${school || ""}`} kind={kind} initialSchool={typeof school === "string" ? school : ""} />
    </DashboardLayout>
  );
}
