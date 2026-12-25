"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, BriefcaseBusiness, GraduationCap, LockKeyhole } from "lucide-react";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import { useParams } from "next/navigation";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/shared/nepaliDate";

export default function TeacherSharePage() {
  const params = useParams();
  const { calendar } = useCalendarPreference();
  const monthYear = (value) => formatMonthYear(value, calendar);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!params?.token) return;
    fetch(`/api/teacher-shares/${params.token}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "This shared record cannot be opened.");
        setRecord(payload.data?.record || null);
      })
      .catch((reason) => setError(reason.message));
  }, [params?.token]);

  if (error) {
    return <DashboardLayout><AlertBanner type="error" title="Teacher record unavailable" message={`${error} Sign in as the named school administrator to continue.`} action={<Link href="/login" className="btn btn-secondary btn-sm">Sign in</Link>} /></DashboardLayout>;
  }
  if (!record) return <DashboardLayout><LoadingState title="Opening shared record" message="Checking the link and school access." /></DashboardLayout>;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-4">
        <PageHeader icon={BriefcaseBusiness} eyebrow="Teacher record share" title={record.teacher.name} description="A teacher-shared record for this school. It includes school history, Praavyo training certificates and experiences verified by a school." />
        <section className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2"><span className="badge badge-success"><LockKeyhole size={13} /> Private school share</span>{record.teacher.subject && <span className="badge badge-neutral">{record.teacher.subject}</span>}</div>
          {record.teacher.qualification && <p className="mt-3 text-sm text-muted">Qualification: <strong className="text-ink">{record.teacher.qualification}</strong></p>}
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><BriefcaseBusiness className="text-brand-strong" /> Teaching history</h2>
          <div className="mt-4 divide-y divide-line">{record.schools.map((school) => <div key={school.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0"><div><p className="font-semibold text-ink">{school.schoolName}</p><p className="text-sm text-muted">{[school.designation, school.employmentType, monthYear(school.joinedAt), school.leftAt ? monthYear(school.leftAt) : "Present"].filter(Boolean).join("\u00a0· ")}</p></div><span className="badge badge-neutral text-xs">{school.status === "LEFT" ? "Former" : "Current"}</span></div>)}</div>
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><GraduationCap className="text-brand-strong" /> Verified experience</h2>
          {record.entries.length === 0 ? <p className="mt-3 text-sm text-muted">No school-verified teacher experiences are attached yet.</p> : <div className="mt-4 grid gap-3 md:grid-cols-2">{record.entries.map((entry) => <article key={entry.id} className="rounded-card border border-line p-3"><div className="flex items-center gap-2"><BadgeCheck className="text-success" size={16} /><span className="badge badge-success text-xs">Verified</span></div><p className="mt-2 font-semibold text-ink">{entry.title}</p><p className="text-sm text-muted">{[entry.organisation, monthYear(entry.startDate), monthYear(entry.endDate)].filter(Boolean).join("\u00a0· ")}</p>{entry.description && <p className="mt-2 whitespace-pre-line text-sm text-body">{entry.description}</p>}</article>)}</div>}
        </section>
        <section className="card p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ink"><BadgeCheck className="text-success" /> Praavyo training certificates</h2>
          {record.certificates.length === 0 ? <p className="mt-3 text-sm text-muted">No Praavyo training certificates are attached yet.</p> : <div className="mt-4 divide-y divide-line">{record.certificates.map((certificate) => <div key={certificate.id} className="py-3 first:pt-0"><p className="font-semibold text-ink">{certificate.title}</p><p className="text-sm text-muted">{[certificate.duration, certificate.schoolName, monthYear(certificate.trainedOn)].filter(Boolean).join("\u00a0· ")}</p></div>)}</div>}
        </section>
      </div>
    </DashboardLayout>
  );
}
