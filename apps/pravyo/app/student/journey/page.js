"use client";

import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { GraduationCap as FaGraduationCap } from "lucide-react";
import StudentHistory from "@/components/student/StudentHistory";
import MyPortfolio from "@/components/portfolio/MyPortfolio";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import StudentPublicProfileCard from "@/components/student/StudentPublicProfileCard";
import StudentTalentDiscoveryCard from "@/components/student/StudentTalentDiscoveryCard";

export default function StudentJourneyPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated" || searchParams.get("section") !== "talent") return;
    window.requestAnimationFrame(() => document.getElementById("talent-discovery")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [status, searchParams]);

  if (status === "loading") {
    return (
      <DashboardLayout>
        <LoadingState
          title="Opening your journey"
          message="Loading your schools, achievements, and writing history."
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
          message="Please sign in with a student account to view your journey."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <PageHeader
          icon={FaGraduationCap}
          eyebrow="Student"
          title="My Journey"
          description="Your full record across every school and academic year — schools, achievements, and published writing."
        />
        {session?.user?.lifelong && (
          <AlertBanner
            type="info"
            className="mt-4"
            title="Your school years here are complete. Your journey continues."
            message="Everything your schools issued stays yours for life: results, certificates and your journey. Keep adding to your portfolio below: courses, awards, work and skills. Add a recovery email in Settings so you can always get back in."
          />
        )}
        <div className="mt-4 space-y-4">
          <StudentHistory />
          <StudentPublicProfileCard />
          <StudentTalentDiscoveryCard />
          {/* Self-added entries, shown apart from what schools issued. */}
          <MyPortfolio role="STUDENT" />
        </div>
      </div>
    </DashboardLayout>
  );
}
