import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentDesk from "@/components/desk/StudentDesk";
import KhojWallCard from "@/components/khoj/KhojWallCard";
import SchoolWallFeed from "@/components/student/SchoolWallFeed";
import { khojCard } from "@/lib/khoj/words";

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
    <DashboardLayout allowSidebarCollapse>
      <div className="mx-auto max-w-2xl">
        <StudentDesk className="mb-3" canWrite={!session.user.lifelong} />
        {!session.user.lifelong && <KhojWallCard camp={await khojCard().catch(() => null)} student className="mb-3" />}
        <SchoolWallFeed feedLayout surface={session.user.independent ? null : undefined} />
      </div>
    </DashboardLayout>
  );
}
