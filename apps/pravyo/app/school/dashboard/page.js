"use client";

import { readJson } from "@/lib/client/readJson";
import { Suspense, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";

const StudentManager = dynamic(
  () => import("@/components/dashboard/StudentManager"),
  {
    loading: () => (
      <LoadingState title="Loading students" message="Preparing your student records." />
    ),
  }
);
const SectionManager = dynamic(() => import("@/components/school/SectionManager"));
const SubjectManager = dynamic(() => import("@/components/school/SubjectManager"));
const StudentTransferPanel = dynamic(
  () => import("@/components/dashboard/StudentTransferPanel"),
  {
    loading: () => (
      <LoadingState title="Loading transfers" message="Preparing student transfer requests." />
    ),
  }
);
const TeacherManager = dynamic(
  () => import("@/components/dashboard/TeacherManager"),
  {
    loading: () => (
      <LoadingState title="Loading teachers" message="Preparing teacher and mentor records." />
    ),
  }
);
const DashboardOverview = dynamic(
  () => import("@/components/dashboard/DashboardOverview"),
  {
    loading: () => (
      <LoadingState title="Loading overview" message="Preparing school dashboard statistics." />
    ),
  }
);
const SchoolAnalytics = dynamic(() => import("@/components/school/SchoolAnalytics"));
// Feedback the school receives from its students and parents. (Its own
// feedback to Praavyo is sent from the menu under the school's name.)
const FeedbackInbox = dynamic(
  () => import("@/components/feedback/FeedbackInbox"),
  {
    loading: () => (
      <LoadingState title="Loading feedback" message="Collecting what students and parents sent." />
    ),
  }
);
const SchoolTrainings = dynamic(
  () => import("@/components/trainings/SchoolTrainings"),
  {
    loading: () => (
      <LoadingState title="Loading trainings" message="Preparing Praavyo trainings for your school." />
    ),
  }
);
// Photo albums; public ones feed the school website's Gallery.
const SchoolGalleryManager = dynamic(
  () => import("@/components/school/SchoolGalleryManager"),
  {
    loading: () => (
      <LoadingState title="Loading gallery" message="Collecting your school's albums." />
    ),
  }
);
const AbsenceNotes = dynamic(() => import("@/components/attendance/AbsenceNotes"), {
  loading: () => <LoadingState title="Opening absence notes" message="One moment." />,
});
const SchoolChats = dynamic(() => import("@/components/chat/SchoolChats"), {
  loading: () => <LoadingState title="Opening student messages" message="One moment." />,
});
// Questions visitors send from the school's public page.
const SchoolInquiryInbox = dynamic(
  () => import("@/components/school/SchoolInquiryInbox"),
  {
    loading: () => (
      <LoadingState title="Loading inquiries" message="Collecting questions from your public page." />
    ),
  }
);
const SchoolTalentDiscoveryManager = dynamic(() => import("@/components/school/SchoolTalentDiscoveryManager"), {
  loading: () => <LoadingState title="Loading talent discovery" message="Preparing student approvals and opportunity requests." />,
});
const FeedbackForm = dynamic(
  () => import("@/components/feedback/FeedbackForm"),
  {
    loading: () => (
      <LoadingState title="Loading feedback" message="Preparing feedback form." />
    ),
  }
);
const EnhancedStudentRegistration = dynamic(
  () => import("@/components/school/EnhancedStudentRegistration"),
  {
    loading: () => (
      <LoadingState title="Loading student registration" message="Preparing the student registration form." />
    ),
  }
);
const EnhancedTeacherRegistration = dynamic(
  () => import("@/components/school/EnhancedTeacherRegistration"),
  {
    loading: () => (
      <LoadingState title="Loading teacher registration" message="Preparing the teacher registration form." />
    ),
  }
);
const SchoolSettingsManager = dynamic(
  () => import("@/components/settings/SchoolSettingsManager"),
  {
    loading: () => (
      <LoadingState title="Loading settings" message="Preparing school configuration." />
    ),
  }
);
const ShowcaseProfileManager = dynamic(
  () => import("@/components/school/ShowcaseProfileManager"),
  {
    loading: () => (
      <LoadingState title="Loading showcase profile" message="Preparing your public school profile." />
    ),
  }
);
const SchoolSettingsHistory = dynamic(
  () => import("@/components/school/SchoolSettingsHistory"),
  {
    loading: () => (
      <LoadingState title="Loading history" message="Preparing recent school changes." />
    ),
  }
);
// Every notice in one place: school notices (students / teachers / parents),
// event notices and received notices. Replaced Student Notices, Teacher
// Notices and Received Notices (old links redirect below).
const SchoolNoticeCenter = dynamic(
  () => import("@/components/school/SchoolNoticeCenter"),
  {
    loading: () => (
      <LoadingState title="Loading notices" message="Preparing your notice board tools." />
    ),
  }
);
const SchoolMagazineManager = dynamic(
  () => import("@/components/school/SchoolMagazineManager"),
  {
    loading: () => (
      <LoadingState title="Loading school magazine" message="Preparing review and publishing tools." />
    ),
  }
);
import { Clock as FaClock } from "lucide-react";
import SchoolEventWorkspace from "@/components/events/SchoolEventWorkspace";
const PlatformEventsManager = dynamic(
  () => import("@/components/events/PlatformEventsManager"),
  {
    loading: () => (
      <LoadingState title="Loading platform events" message="Preparing Praavyo competition invitations." />
    ),
  }
);

function SchoolDashboardContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const section = searchParams.get("section");
  // The URL is the only source of the active tab. Overview's link has no
  // `?tab=`, so a missing param must mean "overview" — keeping the tab in
  // state that only updated when a param existed left the admin stuck on the
  // previous tab (e.g. Student Transfer → Overview did nothing).
  const activeTab = !tabParam
    ? "overview"
    : ["judging", "events"].includes(tabParam)
      ? "school-events"
      : tabParam;

  // The old separate notice screens now live in Notices; bookmarks and
  // links saved before keep working.
  useEffect(() => {
    const audience = { "student-notices": "students", "teacher-notices": "teachers" }[tabParam];
    if (audience) router.replace(`/school/dashboard?tab=notices&section=school&audience=${audience}`);
    // The year report moved from Home to its own screen.
    if ((!tabParam || tabParam === "overview") && ["students", "transfers", "events"].includes(section)) {
      router.replace(`/school/dashboard?tab=report&section=${section}`);
    }
    if (tabParam === "platform-events" && searchParams.get("kind") === "trainings") router.replace("/school/dashboard?tab=platform-events&section=trainings");
  }, [tabParam, section, searchParams, router]);

  const [schoolGrades, setSchoolGrades] = useState([]);

  const isPending = session?.user?.status === "PENDING";

  async function fetchData() {
    try {
      // The config call also creates the school's SchoolConfig on first visit.
      const [, gradesRes] = await Promise.all([
        fetch("/api/school/config", { cache: "no-store" }),
        fetch("/api/school/grade-structure", { cache: "no-store" }),
      ]);

      if (gradesRes.ok) {
        const gradesData = await readJson(gradesRes);
        const gradeOptions = gradesData.grades || gradesData.data?.grades || [];
        setSchoolGrades(
          gradeOptions
            .map((grade) => grade?.name || grade?._id || grade)
            .filter(Boolean)
        );
      } else {
        setSchoolGrades([]);
      }
    } catch (error) {
      console.error("Error fetching data", error);
    }
  }

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    // This effect starts an asynchronous server refresh; state changes occur
    // in the fetch callbacks, not during the effect body itself.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (status === "authenticated") fetchData();
  }, [status, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen bg-canvas p-4 sm:p-5 text-ink">
        <LoadingState
          title="Opening school dashboard"
          message="Loading students, events, notices, and publishing tools."
          className="min-h-[70vh]"
        />
      </div>
    );
  }

  return (
    <DashboardLayout isPending={isPending}>
        {isPending && (
          <div className="rounded-card border border-brand bg-brand-soft p-4 sm:p-5 mb-4 flex items-center gap-4 text-brand-strong">
            <div className="p-3 bg-brand-soft rounded-full">
              <FaClock className="text-brand-strong text-2xl" />
            </div>
            <div>
              <h3 className="font-semibold text-ink">Account Pending Approval</h3>
              <p className="text-muted mt-1">
                Your school account is currently under review by the Super Admin.
                You will receive full access once your account is approved.
              </p>
            </div>
          </div>
        )}

        {/* Content Area - Hide if Pending */}
        {isPending ? (
          <div className="text-center py-8">
            <AlertBanner
              type="warning"
              title="Approval required"
              message="Your school dashboard will unlock after the Super Admin approves this account."
            />
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <>
                <PageHeader title="Today" />
                <DashboardOverview />
              </>
            )}

            {activeTab === "report" && <SchoolAnalytics />}
            {activeTab === "students" && <StudentManager />}
            {activeTab === "sections" && <SectionManager />}
            {activeTab === "subjects" && <SubjectManager />}

            {activeTab === "student-transfers" && (
              <StudentTransferPanel
                grades={schoolGrades}
                schoolId={session?.user?.id || ""}
                onChanged={() => router.refresh()}
              />
            )}

            {activeTab === "teachers" && <TeacherManager />}
            {activeTab === "talent-discovery" && <SchoolTalentDiscoveryManager />}
            {activeTab === "showcase" && <ShowcaseProfileManager />}
            {activeTab === "feedback" && <FeedbackInbox />}
            {activeTab === "absence-notes" && (
              <>
                <PageHeader title="Absence notes" />
                <AbsenceNotes school />
              </>
            )}
            {activeTab === "student-messages" && (
              <>
                <PageHeader title="Messages between students" />
                <SchoolChats />
              </>
            )}
            {activeTab === "inquiries" && <SchoolInquiryInbox />}
            {activeTab === "gallery" && <SchoolGalleryManager />}
            {activeTab === "praavyo-feedback" && (
              <>
                <PageHeader title="Feedback to Praavyo" />
                <FeedbackForm audience="school" />
              </>
            )}
            {activeTab === "register-student" && (
              <EnhancedStudentRegistration
                schoolId={session?.user?.id}
                onSuccess={() => router.refresh()}
              />
            )}
            {activeTab === "register-teacher" && (
              <EnhancedTeacherRegistration
                schoolId={session?.user?.id}
                onSuccess={() => router.refresh()}
              />
            )}
            {activeTab === "settings" && <SchoolSettingsManager />}
            {activeTab === "history" && <SchoolSettingsHistory />}

            {activeTab === "school-events" && <SchoolEventWorkspace programs={section === "programs"} />}
            {activeTab === "platform-events" && (section === "trainings" ? <SchoolTrainings /> : <PlatformEventsManager />)}
            {activeTab === "notices" && <SchoolNoticeCenter />}
            {activeTab === "magazine" && <SchoolMagazineManager />}
          </>
        )}

    </DashboardLayout>
  );
}

export default function SchoolDashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas p-4 sm:p-5 text-ink">
          <LoadingState title="Loading dashboard" message="Preparing your school workspace." />
        </div>
      }
    >
      <SchoolDashboardContent />
    </Suspense>
  );
}
