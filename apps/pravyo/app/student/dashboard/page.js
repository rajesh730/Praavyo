"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TodayPanel from "@/components/dashboard/TodayPanel";
import StudentActivityOverview from "@/components/student/StudentActivityOverview";
import MyTrainings from "@/components/trainings/MyTrainings";
import StudentResultCard from "@/components/student/StudentResultCard";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";

export default function StudentDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <DashboardLayout>
        <LoadingState
          title="Opening student dashboard"
          message="Loading notices, events, writing tasks, and achievements."
          className="min-h-[70vh]"
        />
      </DashboardLayout>
    );
  }

  if (session?.user?.role !== "STUDENT") {
    return (
      <DashboardLayout>
        <AlertBanner
          type="error"
          title="Student access required"
          message="Please sign in with a student account to open this dashboard."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto">
        <PageHeader title={`Namaste, ${String(session.user.name || "Student").split(" ")[0]}`} />
        <TodayPanel role="STUDENT" />

        <div className="mt-4">
          <StudentResultCard />
        </div>

        <div className="mt-4">
          <MyTrainings />
        </div>

        <div className="mt-4">
          <StudentActivityOverview />
        </div>
      </div>
    </DashboardLayout>
  );
}
