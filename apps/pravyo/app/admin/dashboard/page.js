"use client";

import { Suspense, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import AdminEvents from "@/components/admin/AdminEvents";
import DeskManager from "@/components/admin/DeskManager";
import SchoolAccounts from "@/components/admin/SchoolAccounts";
import SchoolSpotlightManager from "@/components/admin/SchoolSpotlightManager";
import StarStudentsManager from "@/components/admin/StarStudentsManager";
import DashboardLayout from "@/components/layout/DashboardLayout";
import NoticeManager from "@/components/notices/NoticeManager";
import AdminTrainingsManager from "@/components/trainings/AdminTrainingsManager";
import PlatformEventsKindSwitch from "@/components/trainings/PlatformEventsKindSwitch";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";

/** Super Admin's screens behind one address: `?tab=`. Each says its own name once. */
const SCREENS = {
  approvals: () => <><PageHeader title="Approvals" /><SchoolAccounts key="approvals" asking /></>,
  schools: () => <><PageHeader title="Schools" /><SchoolAccounts key="schools" /></>,
  events: () => <PlatformEventsKindSwitch storageKey="admin:platform-events:kind" competitions={<AdminEvents />} trainings={<AdminTrainingsManager />} />,
  notices: () => <NoticeManager scopeMode="platform" title="Notices" />,
  spotlight: () => <SchoolSpotlightManager />,
  stars: () => <StarStudentsManager />,
  desk: () => <DeskManager />,
};
// Judging and results are on each event's own page now.
const MOVED = { judging: "events", results: "events" };

function AdminDashboardContent() {
  const { status } = useSession();
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const Screen = SCREENS[MOVED[asked] || asked] || SCREENS.approvals;

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  return <DashboardLayout>{status === "authenticated" ? <Screen /> : <LoadingState title="Loading" message="" />}</DashboardLayout>;
}

export default function AdminDashboard() {
  return <Suspense fallback={null}><AdminDashboardContent /></Suspense>;
}
