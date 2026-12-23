import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";
import PageHeader from "@/components/ui/PageHeader";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import ConnectSchoolCard from "@/components/student/ConnectSchoolCard";
import MyDetailsCard from "@/components/student/MyDetailsCard";
import RecoveryEmailCard from "@/components/student/RecoveryEmailCard";
import { settingsTab, studentSettingsTabs } from "@/lib/students/studentScreens";

export const metadata = { title: "Settings" };

/** How the student's account works. How others see them is in Manage profile. */
export default async function StudentAccountPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");

  const { independent, lifelong, email } = session.user;
  const tabs = studentSettingsTabs({ lifelong });
  const asked = (await searchParams)?.tab;
  const active = tabs.some(([id]) => id === asked) ? asked : "personal";

  return (
    <DashboardLayout>
      <PageHeader title="Settings" />
      <nav aria-label="Settings" className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {tabs.map(([id, label]) => (
          <Link key={id} href={settingsTab(id)} aria-current={active === id ? "page" : undefined} className={`btn ${active === id ? "btn-primary" : "btn-secondary"}`}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="max-w-2xl space-y-4">
        {active === "personal" && <MyDetailsCard />}
        {active === "school" && (independent ? <ConnectSchoolCard /> : <MyDetailsCard part="school" />)}
        {active === "security" && (
          <>
            <ChangePasswordCard
              endpoint="/api/student/password"
              note={
                independent
                  ? "Use at least 8 characters."
                  : "Your starting password is password@123, and it goes back to that if your school resets it. Choose your own: at least 8 characters."
              }
            />
            {/* Lets "Forgot password" work, also after leaving the school. */}
            <RecoveryEmailCard suggestedEmail={independent ? email : ""} />
          </>
        )}
        {active === "notifications" && <PermissionsSection role="STUDENT" className="card p-4" />}
      </div>
    </DashboardLayout>
  );
}
