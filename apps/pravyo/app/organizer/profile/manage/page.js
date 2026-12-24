import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import ManageOrganizerProfile from "@/components/organizer/ManageOrganizerProfile";
import PageHeader from "@/components/ui/PageHeader";

export const metadata = { title: "Manage profile" };

export default async function ManageOrganizerProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        <Link href="/organizer/profile" className="mb-2 hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> My Profile</Link>
        <PageHeader title="Manage profile" />
        <ManageOrganizerProfile />
      </div>
    </DashboardLayout>
  );
}
