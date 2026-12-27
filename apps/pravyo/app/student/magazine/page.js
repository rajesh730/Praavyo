import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentMagazineLibrary from "@/components/student/StudentMagazineLibrary";

export const metadata = {
  title: "School Magazine",
  description: "Read weekly school magazine issues",
};

export default async function StudentMagazinePage() {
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
        <h1 className="sr-only">School Magazine</h1>
        <StudentMagazineLibrary independent={Boolean(session.user.independent)} />
      </div>
    </DashboardLayout>
  );
}
