import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import PermissionsSection from "@/components/notifications/PermissionsSection";
import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";
import TeacherProfilePart from "@/components/teacher/profile/TeacherProfilePart";
import { TEACHER_SETTINGS_PATH, teacherSettingsTabs } from "@/lib/teachers/teacherScreens";

export const metadata = { title: "Settings" };

/** How the teacher's account works. How others see them is in Manage profile. */
export default async function TeacherSettingsPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "TEACHER") redirect("/");
  const { lifelong } = session.user;
  const tabs = teacherSettingsTabs({ lifelong });
  const asked = (await searchParams)?.tab;
  const active = tabs.some(([id]) => id === asked) ? asked : "personal";

  return (
    <DashboardLayout>
      <PageHeader title="Settings" />
      <nav aria-label="Settings" className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {tabs.map(([id, label]) => (
          <Link key={id} href={`${TEACHER_SETTINGS_PATH}?tab=${id}`} aria-current={active === id ? "page" : undefined} className={`btn ${active === id ? "btn-primary" : "btn-secondary"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <div className="max-w-2xl">
        {active === "personal" && <TeacherProfilePart part="personal" />}
        {active === "security" && (
          <ChangePasswordCard note={lifelong ? "Keep your password safe: it is how you reach your record from now on." : undefined} />
        )}
        {active === "notifications" && <PermissionsSection role="TEACHER" className="card p-4" />}
      </div>
    </DashboardLayout>
  );
}
