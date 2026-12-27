import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FaultReport from "@/components/admin/FaultReport";

export const metadata = { title: "Fault Report - Admin Panel", description: "What went wrong in Praavyo." };

export default async function AdminFaultsPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  return (
    <DashboardLayout>
      <FaultReport />
    </DashboardLayout>
  );
}
