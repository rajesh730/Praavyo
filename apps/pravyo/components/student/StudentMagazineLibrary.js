"use client";

import { useMemo } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import AlertBanner from "@/components/ui/AlertBanner";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import { IssueCard } from "@/components/writing/MagazineIssue";
import useStudentReadingSurface from "@/lib/client/useStudentReadingSurface";

/** `independent`: no school, so the magazines schools show to everyone, and no badge to clear. */
export default function StudentMagazineLibrary({ independent = false }) {
  const { data, loading, error } = useStudentReadingSurface({
    endpoint: "/api/student/magazine",
    surface: independent ? null : "student.schoolMagazine",
  });
  const issues = useMemo(() => data?.issues || [], [data]);
  const months = useMemo(() => [...new Set(issues.map((issue) => issue.monthLabel).filter(Boolean))], [issues]);
  const [remembered, setMonth] = useRememberedState("student-magazine:month", "ALL");
  const month = months.includes(remembered) ? remembered : "ALL";

  if (loading) return <LoadingState title="Opening School Magazine" message="Loading published magazine issues." />;
  if (error) return <AlertBanner type="error" title="Unable to load School Magazine" message={error} />;
  if (!issues.length) return <EmptyState icon={BookOpen} title="No magazine yet" description="You can read stories on the Wall now." action={<Link href="/student/school-wall" className="btn btn-primary">Open the Wall</Link>} />;

  return (
    <div className="space-y-3">
      {months.length > 1 && (
        <select value={month} onChange={(event) => setMonth(event.target.value)} aria-label="Month" className="input sm:max-w-xs">
          <option value="ALL">All months</option>
          {months.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {issues.filter((issue) => month === "ALL" || issue.monthLabel === month)
          .map((issue) => <IssueCard key={issue.id} issue={issue} href={`/student/magazine/issues/${issue.id}`} />)}
      </div>
    </div>
  );
}
