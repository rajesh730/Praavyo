import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import WallMagazineTabs from "@/components/student/WallMagazineTabs";
import SchoolWallFeed from "@/components/student/SchoolWallFeed";

export const metadata = {
  title: "School Wall",
  description: "Read writing posted by students from your school",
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
        <WallMagazineTabs active="/student/school-wall" />
        <SchoolWallFeed />
      </div>
    </DashboardLayout>
  );
}
