import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import KhojTabs from "@/components/khoj/KhojTabs";
import KhojFeed from "@/components/khoj/KhojFeed";

export const metadata = { title: "Praavyo Khoj" };

export default async function StudentKhojPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <KhojTabs active="words" />
      <KhojFeed student startMine={(await searchParams)?.tab === "mine"} />
    </DashboardLayout>
  );
}
