import Link from "next/link";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import MyPortfolio from "@/components/portfolio/MyPortfolio";
import TeacherCertificates from "@/components/teacher/workspace/TeacherCertificates";
import TeacherProfilePart from "@/components/teacher/profile/TeacherProfilePart";
import { TEACHER_PROFILE_PATH, TEACHER_PROFILE_SECTIONS } from "@/lib/teachers/teacherScreens";

export const metadata = { title: "My Profile" };

/** One part of My Profile on its own page. */
export default async function TeacherProfileSectionPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "TEACHER") redirect("/");
  const { section } = await params;
  if (!Object.hasOwn(TEACHER_PROFILE_SECTIONS, section)) notFound();

  return (
    <DashboardLayout>
      <div className={`mx-auto ${["manage", "share"].includes(section) ? "max-w-2xl" : "max-w-5xl"}`}>
        <Link href={TEACHER_PROFILE_PATH} className="mb-2 hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> My Profile</Link>
        <PageHeader title={TEACHER_PROFILE_SECTIONS[section]} />
        {section === "portfolio" ? <MyPortfolio role="TEACHER" />
          : section === "certificates" ? <TeacherCertificates emptyMessage="Praavyo trainings you complete through any school appear here, and stay yours." />
          : <TeacherProfilePart part={section} />}
      </div>
    </DashboardLayout>
  );
}
