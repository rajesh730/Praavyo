"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TodayPanel from "@/components/dashboard/TodayPanel";
import StudentDesk from "@/components/desk/StudentDesk";
import StudentHighlight from "@/components/student/StudentHighlight";
import MyTrainings from "@/components/trainings/MyTrainings";
import StudentResultCard from "@/components/student/StudentResultCard";
import StudentTodo from "@/components/student/StudentTodo";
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
          title="Opening Home"
          message="One moment."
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

  // One Home for every student. Until a school is connected, what is left to
  // set up takes the place of the result.
  const independent = Boolean(session.user.independent);

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto">
        <PageHeader title={`Namaste, ${String(session.user.name || "Student").split(" ")[0]}`} />
        <TodayPanel role="STUDENT" hasSchool={!independent} />

        <div className="mt-5">
          {independent ? <StudentTodo /> : <StudentResultCard />}
        </div>

        <div className="mt-4">
          <MyTrainings />
        </div>

        <StudentDesk canWrite={!session.user.lifelong} />

        <div className="mt-4">
          <StudentHighlight canWrite={!session.user.lifelong} />
        </div>
      </div>
    </DashboardLayout>
  );
}
