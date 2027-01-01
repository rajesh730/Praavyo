"use client";

/* eslint-disable @next/next/no-img-element -- the logo comes from a runtime media address. */
import Link from "next/link";
import { ChevronRight, CircleCheck, MessageSquareText, School } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import { SchoolRow, useEventsToJoin } from "./SchoolRows";

function Rows({ id, title, rows }) {
  if (!rows.length) return null;
  return (
    <section aria-labelledby={id} className="min-w-0">
      <h2 id={id} className="mb-2">{title}</h2>
      <div className="list">{rows.map((row) => <SchoolRow key={`${row.href}:${row.title}`} row={row} />)}</div>
    </section>
  );
}

/** My School, first tab: only what is new or waiting, so nobody has to open every tab. */
export default function MySchoolToday() {
  const { answer, error, loading } = useAnswer("/api/student/my-school");
  const events = useEventsToJoin({ ownSchool: true });
  const data = answer?.data;

  if (error) return <AlertBanner type="error" title="My School did not open" message={error} />;
  if (!data || loading || events.loading) return <LoadingState title="Opening My School" message="One moment." />;

  const yours = data.waiting.filter(({ who }) => who === "YOU");
  const waiting = [...events.rows, ...yours, ...data.waiting.filter(({ who }) => who !== "YOU")];
  return (
    <div className="space-y-4">
      <header className="card flex items-center gap-3 p-4">
        {data.school.logoUrl
          ? <img src={data.school.logoUrl} alt="" className="h-14 w-14 shrink-0 rounded-card border border-line bg-white object-contain p-1" />
          : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-card bg-brand-soft text-brand-strong"><School aria-hidden className="h-7 w-7" /></span>}
        <div className="min-w-0">
          <h1 className="text-xl">{data.school.name}</h1>
          <p className="text-sm text-muted">{data.grade}</p>
          {data.classTeacher && <p className="text-sm text-muted">Class teacher: {data.classTeacher}</p>}
        </div>
      </header>
      {data.missing && <AlertBanner type="warning" title="Something from your school did not load" message="Open this page again in a moment." />}
      {data.fresh.length || waiting.length ? (
        <div className={`grid items-start gap-5 ${data.fresh.length && waiting.length ? "lg:grid-cols-2" : ""}`}>
          <Rows id="school-new" title="New" rows={data.fresh} />
          <Rows id="school-waiting" title="Waiting" rows={waiting} />
        </div>
      ) : !data.missing && <EmptyState icon={CircleCheck} title="Nothing is waiting" description="New notices, results and events from your school appear here." />}
      <div className="list">
        <Link href="/student/feedback" className="list-row"><MessageSquareText aria-hidden /><span className="min-w-0 flex-1">Write to my school</span><ChevronRight aria-hidden /></Link>
      </div>
    </div>
  );
}
