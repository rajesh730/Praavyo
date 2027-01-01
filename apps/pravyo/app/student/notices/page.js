import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentNoticeBoard from "@/components/student/StudentNoticeBoard";

export const metadata = {
  title: "Student Notices",
  description: "Notices for students",
};

export default async function StudentNoticesPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-4">
        <StudentNoticeBoard inMySchool={!session.user.independent} />
      </div>
    </DashboardLayout>
  );
}
