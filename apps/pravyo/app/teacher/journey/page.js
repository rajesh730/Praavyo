import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import TeacherProfileOverview from "@/components/teacher/profile/TeacherProfileOverview";

export const metadata = { title: "My Profile" };

/**
 * The teacher's own record across every school. It needs no current school,
 * so a teacher who left every school (lifelong mode, see proxy.js) keeps it.
 */
export default async function TeacherProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "TEACHER") redirect("/");

  return (
    <DashboardLayout>
      {session.user.lifelong && (
        <AlertBanner
          type="info"
          className="mb-4"
          title="You are not working at a school on Praavyo right now."
          message="Your record stays yours. When a school adds you again, your workspace opens as before."
        />
      )}
      <TeacherProfileOverview />
    </DashboardLayout>
  );
}
