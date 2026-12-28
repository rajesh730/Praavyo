import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FreeTrainingList from "@/components/freeTraining/FreeTrainingList";

export const metadata = { title: "Free Training - Admin Panel" };

export default async function AdminFreeTrainingPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  return (
    <DashboardLayout>
      <FreeTrainingList />
    </DashboardLayout>
  );
}
