import Link from "next/link";
import { Lock } from "lucide-react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import { settingsTab } from "@/lib/students/studentScreens";
import { STUDENT_NAV_LINKS, linkHrefs } from "@/components/navigation/appNavigation";

export const metadata = { title: "Connect my school" };

/** Where a school's own screens lead while the student has no school. */
export default async function ConnectSchoolPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");

  // Only a screen from the student's own menu, never an address from the URL.
  const asked = String((await searchParams)?.for || "");
  const screen = STUDENT_NAV_LINKS.find((link) => linkHrefs(link).includes(asked));
  if (!session.user.independent) redirect(screen?.href || "/student/school-wall");
  // The code itself has one place: Settings → My school.
  if (!screen) redirect(settingsTab("school"));

  return (
    <DashboardLayout>
      <PageHeader title={screen.name} />
      <div className="card flex flex-col items-center gap-3 p-8 text-center">
        <Lock aria-hidden size={28} className="text-subtle" />
        <p className="text-ink">This opens when your school is connected.</p>
        <Link href={settingsTab("school")} className="btn btn-primary">Connect my school</Link>
      </div>
    </DashboardLayout>
  );
}
