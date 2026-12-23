import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import IndependentStudentsTabs from "@/components/admin/IndependentStudentsTabs";

export const metadata = {
  title: "Independent Students - Admin Panel",
  description: "Students who joined Praavyo without a school.",
};

export default async function AdminIndependentStudentsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  const asked = (await searchParams)?.tab;
  const tab = ["writing", "photos"].includes(asked) ? asked : "students";
  return (
    <DashboardLayout>
      <PageHeader
        icon={UserRound}
        eyebrow="Admin"
        title="Independent Students"
      />
      <IndependentStudentsTabs initial={tab} />
    </DashboardLayout>
  );
}
