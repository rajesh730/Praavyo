import Link from "next/link";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import MyPortfolio from "@/components/portfolio/MyPortfolio";
import StudentPhotoEditor from "@/components/student/StudentPhotoEditor";
import StudentPublicProfileCard from "@/components/student/StudentPublicProfileCard";
import StudentRecords from "@/components/student/StudentRecords";
import StudentTalentDiscoveryCard from "@/components/student/StudentTalentDiscoveryCard";
import { CONNECT_SCHOOL_PATH } from "@/lib/navigation/studentAreas";
import { PROFILE_PATH, PROFILE_SECTIONS } from "@/lib/students/studentScreens";

export const metadata = { title: "My Profile" };

/** One part of My Profile on its own page. */
export default async function StudentProfileSectionPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const { section } = await params;
  if (!Object.hasOwn(PROFILE_SECTIONS, section)) notFound();
  const { independent, lifelong } = session.user;
  if (section === "talent" && independent) redirect(CONNECT_SCHOOL_PATH);

  return (
    <DashboardLayout>
      <div className={`mx-auto ${section === "manage" ? "max-w-2xl" : "max-w-5xl"}`}>
        <Link href={PROFILE_PATH} className="mb-2 hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> My Profile</Link>
        <PageHeader title={PROFILE_SECTIONS[section]} />
        {section === "manage" ? (
          <div className="space-y-4"><StudentPhotoEditor /><StudentPublicProfileCard /></div>
        ) : section === "portfolio" ? <MyPortfolio role="STUDENT" withoutSchool={Boolean(independent)} />
          : section === "talent" ? <StudentTalentDiscoveryCard />
          : <StudentRecords kind={section} independent={Boolean(independent)} lifelong={Boolean(lifelong)} />}
      </div>
    </DashboardLayout>
  );
}
