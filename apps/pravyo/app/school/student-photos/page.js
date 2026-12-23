import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import StudentPhotoReview from "@/components/student/StudentPhotoReview";

export const metadata = { title: "Student photos" };

export default async function SchoolStudentPhotosPage() {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "SCHOOL_ADMIN") redirect("/login");
  return (
    <DashboardLayout>
      <PageHeader title="Student photos" />
      <StudentPhotoReview />
    </DashboardLayout>
  );
}
