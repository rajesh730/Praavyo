import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import KhojManager from "@/components/khoj/KhojManager";

export const metadata = { title: "Praavyo Khoj - Admin Panel" };

export default async function AdminKhojPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  return (
    <DashboardLayout>
      <KhojManager startView={(await searchParams)?.view} />
    </DashboardLayout>
  );
}
