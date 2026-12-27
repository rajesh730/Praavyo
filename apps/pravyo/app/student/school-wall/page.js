import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentDesk from "@/components/desk/StudentDesk";
import SchoolWallFeed from "@/components/student/SchoolWallFeed";

export const metadata = {
  title: "School Wall",
  description: "Praavyo Desk and writing by students",
};

export default async function StudentSchoolWallPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  return (
    <DashboardLayout>
      <div className="max-w-7xl mx-auto">
        <StudentDesk className="mb-3" canWrite={!session.user.lifelong} />
        <SchoolWallFeed surface={session.user.independent ? null : undefined} />
      </div>
    </DashboardLayout>
  );
}
