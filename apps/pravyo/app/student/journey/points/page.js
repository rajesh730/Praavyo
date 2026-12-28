import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import MyPoints from "@/components/student/MyPoints";
import PageHeader from "@/components/ui/PageHeader";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

export const metadata = { title: "My points" };

export default async function StudentPointsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        <Link href={PROFILE_PATH} className="mb-2 hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> My Profile</Link>
        <PageHeader title="My points" />
        <MyPoints lifelong={Boolean(session.user.lifelong)} />
      </div>
    </DashboardLayout>
  );
}
