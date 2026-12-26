import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import UpdatesPanel from "@/components/admin/UpdatesPanel";
import { periodKind } from "@/lib/shared/periods";

export const metadata = {
  title: "Updates - Admin Panel",
  description: "Visitors, registrations and use of Praavyo, by day, week, month and year.",
};

export default async function AdminUpdatesPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/login");
  }
  const kind = periodKind((await searchParams).tab);
  return (
    <DashboardLayout>
      <UpdatesPanel key={kind} kind={kind} />
    </DashboardLayout>
  );
}
