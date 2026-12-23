"use client";

import { Suspense, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TeacherEventOperations from "@/components/teacher/TeacherEventOperations";
import ProgramManager from "@/components/programs/ProgramManager";
import UpcomingPrograms from "@/components/programs/UpcomingPrograms";
import OverviewTab, { MarksToEnter } from "@/components/teacher/workspace/OverviewTab";
import ExamsTab from "@/components/teacher/workspace/ExamsTab";
import StudentsTab from "@/components/teacher/workspace/StudentsTab";
import PublishingTab from "@/components/teacher/workspace/PublishingTab";
import { useTeacherWorkspace } from "@/components/teacher/workspace/shared";
import TodayPanel from "@/components/dashboard/TodayPanel";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import { BookOpen, CalendarDays, ClipboardCheck, Presentation, Users } from "lucide-react";

/**
 * The teacher workspace, one tab per job. The tabs are the sidebar and phone
 * tab bar entries (`?tab=`, see TEACHER_NAV_LINKS); the workspace is loaded
 * once here and shared, so switching tabs never waits on the network.
 */
const TABS = {
  overview: {
    icon: Presentation,
    title: (name) => `Namaste, ${name}`,
    Component: OverviewTab,
  },
  exams: {
    icon: ClipboardCheck,
    title: () => "Exams",
    Component: ExamsTab,
  },
  students: {
    icon: Users,
    title: () => "My students",
    Component: StudentsTab,
  },
  events: {
    icon: CalendarDays,
    title: () => "Events",
  },
  publishing: {
    icon: BookOpen,
    title: () => "Publishing Desk",
    Component: PublishingTab,
  },
};

export default function TeacherDashboard() {
  return (
    <Suspense fallback={null}>
      <TeacherWorkspace />
    </Suspense>
  );
}

function TeacherWorkspace() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  // "assessment" was the old CAS list; CAS now opens its own workspace from Exams.
  const requestedTab = searchParams.get("tab") === "assessment" ? "exams" : searchParams.get("tab");
  const tabKey = TABS[requestedTab] ? requestedTab : "overview";
  const tab = TABS[tabKey];
  const { workspace, error, reload } = useTeacherWorkspace();

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);

  // My Profile moved to its own pages; saved links keep working.
  useEffect(() => {
    if (requestedTab === "profile") router.replace("/teacher/journey");
  }, [requestedTab, router]);

  const firstName = String(session?.user?.name || "Teacher").split(" ")[0];
  const { Component } = tab;

  let body;
  if (tabKey === "events") {
    body = (
      <div className="space-y-6">
        <ProgramManager mode="teacher" />
        <div>
          <div className="mb-3">
            <h2 className="font-semibold text-ink">Competitions</h2>
          </div>
          <TeacherEventOperations />
        </div>
      </div>
    );
  } else if (error) {
    body = (
      <div className="space-y-3">
        <AlertBanner type="error" title="Workspace unavailable" message={error} />
        <button type="button" onClick={reload} className="btn btn-secondary btn-sm">Try again</button>
      </div>
    );
  } else if (!workspace) {
    body = <LoadingState title="Loading your workspace" message="Checking your classes, subjects and students." />;
  } else {
    body = (
      <>
        {tabKey === "overview" && (
          <>
            <MarksToEnter workspace={workspace} />
            <TodayPanel role="TEACHER" className="mb-5" />
            <UpcomingPrograms className="mb-4" manageHref="/teacher/dashboard?tab=events" />
          </>
        )}
        <Component workspace={workspace} reload={reload} />
      </>
    );
  }

  return (
    <DashboardLayout>
      {/* Same width as the school dashboard: app-frame sets the limit. */}
      <div>
        <PageHeader
          icon={tab.icon}
          eyebrow="Teacher"
          title={tab.title(firstName)}
          description={tab.description}
        />
        {body}
      </div>
    </DashboardLayout>
  );
}
