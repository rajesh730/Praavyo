import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import IndependentStudentDetails from "@/components/admin/IndependentStudentDetails";

export const metadata = { title: "Student - Admin Panel" };

export default async function AdminIndependentStudentPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  const { id } = await params;
  return (
    <DashboardLayout>
      <IndependentStudentDetails studentId={id} />
    </DashboardLayout>
  );
}
