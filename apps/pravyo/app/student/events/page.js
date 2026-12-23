import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { redirect } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentEventWorkspace from "@/components/student/StudentEventWorkspace";

export const metadata = {
  title: "Event Hub - Join Events",
  description: "Browse and join upcoming events",
};

export default async function StudentEventsPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  return (
    <DashboardLayout>
      <StudentEventWorkspace independent={Boolean(session.user.independent)} />
    </DashboardLayout>
  );
}
