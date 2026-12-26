"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, CalendarDays, ChevronRight } from "lucide-react";
import TodayPanel from "@/components/dashboard/TodayPanel";
import SchoolScoreCard from "@/components/school/SchoolScoreCard";
import EmptyState from "@/components/shared/EmptyState";
import AppDate from "@/components/common/AppDate";
import { readJson } from "@/lib/client/readJson";
import { gradeRank } from "@pravyo/core/gradeLevels";

const EVENTS_PATH = "/school/dashboard?tab=school-events";

/** The next three events and programs together, nearest first. */
export function comingUp(events = [], programs = []) {
  return [
    ...events.map((event) => ({
      id: event.id,
      title: event.title,
      date: event.date,
      href: event.scope === "PLATFORM" ? "/school/dashboard?tab=platform-events" : EVENTS_PATH,
    })),
    ...programs.map((program) => ({ id: program._id, title: program.title, date: program.date, href: EVENTS_PATH })),
  ]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 3);
}

/** Every grade once, in school order. Older records say "5" for "Grade 5". */
export function gradeRows(byGrade = []) {
  const rows = new Map();
  byGrade.filter((row) => row.gradeName).forEach((row) => {
    const rank = gradeRank(row.gradeName);
    const key = rank ?? row.gradeName;
    const known = rows.get(key);
    const name = String(row.gradeName);
    rows.set(key, {
      rank: rank ?? Infinity,
      name: known && known.name.length > name.length ? known.name : name,
      count: (known?.count || 0) + row.count,
    });
  });
  return [...rows.values()].sort((a, b) => (a.rank === b.rank ? a.name.localeCompare(b.name) : a.rank - b.rank));
}

async function fetchNumbers() {
  const [stats, programs] = await Promise.all([
    fetch("/api/school/dashboard/stats", { cache: "no-store" }).then((response) => (response.ok ? readJson(response) : Promise.reject(new Error("unavailable")))),
    // Programs are extra: Home still opens without them.
    fetch("/api/programs?upcoming=1", { cache: "no-store" }).then((response) => (response.ok ? readJson(response) : null)).catch(() => null),
  ]);
  return {
    events: comingUp(stats.data?.events?.upcoming, programs?.data?.programs),
    grades: gradeRows(stats.data?.students?.byGrade),
  };
}

/** School Home: what to do, what is waiting, its points, what is next, then the grades. */
export default function DashboardOverview() {
  return (
    <div className="space-y-5">
      <TodayPanel role="SCHOOL_ADMIN" />
      <SchoolScoreCard />
      <SchoolAtAGlance />
      <Link href="/school/dashboard?tab=report" className="card flex items-center gap-3 p-4 font-semibold text-ink hover:bg-surface-2">
        <BarChart3 aria-hidden size={20} className="text-brand" />
        <span className="flex-1">See this year&apos;s report</span>
        <ChevronRight aria-hidden size={18} className="text-subtle" />
      </Link>
    </div>
  );
}

export function SchoolAtAGlance() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchNumbers().then((next) => { setData(next); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (failed) return <EmptyState title="Could not load your school" description="Check your connection and try again." actionLabel="Try again" onAction={load} />;
  if (!data) return <div className="skeleton h-40 rounded-card" role="status" aria-label="Loading" />;

  const total = data.grades.reduce((sum, grade) => sum + grade.count, 0);
  const largest = Math.max(1, ...data.grades.map((grade) => grade.count));

  return (
    <>
      {data.events.length > 0 && (
        <section aria-labelledby="coming-up">
          <h2 id="coming-up" className="mb-2">Coming up</h2>
          <div className="list">
            {data.events.map((event) => (
              <Link key={event.id} href={event.href} className="list-row">
                <CalendarDays aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-semibold">{event.title}</span>
                <span className="shrink-0 text-sm text-muted"><AppDate value={event.date} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {total > 0 && (
        <section aria-labelledby="by-grade" className="card p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="by-grade">Students by grade</h2>
            <Link href="/school/dashboard?tab=students" className="text-sm font-semibold text-brand hover:underline">{total} in all</Link>
          </div>
          <ul className="mt-3 space-y-2">
            {data.grades.map((grade) => (
              <li key={grade.name} className="grid grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
                <span className="truncate font-medium text-ink">{grade.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((grade.count / largest) * 100)}%` }} /></span>
                <span className="text-right font-semibold tabular-nums text-ink">{grade.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
