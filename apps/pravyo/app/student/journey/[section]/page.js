import Link from "next/link";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import BestWorkPicker from "@/components/student/BestWorkPicker";
import CareerDirectionForm from "@/components/student/CareerDirectionForm";
import CareerPreview from "@/components/student/CareerPreview";
import { ReportedMistakes } from "@/components/student/ReportMistake";
import StudentRecommendations from "@/components/student/StudentRecommendations";
import MyCv from "@/components/student/MyCv";
import MyPortfolio from "@/components/portfolio/MyPortfolio";
import StudentPhotoEditor from "@/components/student/StudentPhotoEditor";
import StudentPublicProfileCard from "@/components/student/StudentPublicProfileCard";
import StudentRecords from "@/components/student/StudentRecords";
import StudentTalentDiscoveryCard from "@/components/student/StudentTalentDiscoveryCard";
import { CONNECT_SCHOOL_PATH } from "@/lib/navigation/studentAreas";
import { PROFILE_PATH, PROFILE_SECTIONS } from "@/lib/students/studentScreens";

export const metadata = { title: "My Profile" };

/** The parts that are about the career page itself. */
const CAREER_PARTS = { cv: MyCv, direction: CareerDirectionForm, best: BestWorkPicker, recommendations: StudentRecommendations, preview: CareerPreview, mistakes: ReportedMistakes };
const WIDTHS = { cv: "max-w-6xl", mistakes: "max-w-2xl", manage: "max-w-2xl", direction: "max-w-2xl", recommendations: "max-w-3xl", preview: "max-w-6xl" };

/** One part of My Profile on its own page. */
export default async function StudentProfileSectionPage({ params, searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const { section } = await params;
  if (!Object.hasOwn(PROFILE_SECTIONS, section)) notFound();
  const { independent, lifelong } = session.user;
  if (section === "talent" && independent) redirect(CONNECT_SCHOOL_PATH);

  const CareerPart = Object.hasOwn(CAREER_PARTS, section) ? CAREER_PARTS[section] : null;
  // "Add a role" on the profile opens the form for a role.
  const query = section === "portfolio" ? await searchParams : null;
  const add = String(query?.add || "");
  // Something added for the CV leads back to it.
  const back = query?.from === "cv" ? "cv" : "";

  return (
    <DashboardLayout>
      <div className={`mx-auto ${WIDTHS[section] || "max-w-5xl"}`}>
        <Link href={back ? `${PROFILE_PATH}/${back}` : PROFILE_PATH} className={`mb-2 items-center gap-1.5 text-sm font-semibold text-brand-strong ${back ? "inline-flex min-h-10" : "hidden lg:inline-flex"}`}><ArrowLeft aria-hidden size={16} /> {back ? PROFILE_SECTIONS[back] : "My Profile"}</Link>
        {/* Certificates has a place in the menu, so its name is on top already. */}
        {section !== "certificates" && <PageHeader title={PROFILE_SECTIONS[section]} />}
        {CareerPart ? <CareerPart /> : section === "manage" ? (
          <div className="space-y-4"><StudentPhotoEditor /><StudentPublicProfileCard /></div>
        ) : section === "portfolio" ? <MyPortfolio key={add} role="STUDENT" add={add} withoutSchool={Boolean(independent)} />
          : section === "talent" ? <StudentTalentDiscoveryCard />
          : <StudentRecords kind={section} independent={Boolean(independent)} lifelong={Boolean(lifelong)} />}
      </div>
    </DashboardLayout>
  );
}
