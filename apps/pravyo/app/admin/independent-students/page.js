import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import IndependentStudentsPanel from "@/components/admin/IndependentStudentsPanel";
import IndependentWritingList from "@/components/admin/IndependentWritingList";
import StudentPhotoReview from "@/components/student/StudentPhotoReview";

export const metadata = {
  title: "Independent Students - Admin Panel",
  description: "Students who joined Praavyo without a school.",
};

export default async function AdminIndependentStudentsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") redirect("/login");
  const { tab } = await searchParams;
  return (
    <DashboardLayout>
      {tab === "writing" ? <><h1 className="sr-only">Writing</h1><IndependentWritingList /></>
        : tab === "photos" ? <><h1 className="sr-only">Photos</h1><StudentPhotoReview /></>
        : <IndependentStudentsPanel />}
    </DashboardLayout>
  );
}
