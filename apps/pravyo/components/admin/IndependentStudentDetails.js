"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, LockKeyhole } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import AlertBanner from "@/components/ui/AlertBanner";
import PersonPhoto from "@/components/profile/PersonPhoto";
import IndependentStudentActions from "@/components/admin/IndependentStudentActions";
import IndependentWritingList from "@/components/admin/IndependentWritingList";
import { readJson } from "@/lib/client/readJson";

const ENTRY = {
  PENDING: ["Waiting", "badge-warning"],
  APPROVED: ["Joined", "badge-success"],
  ENROLLED: ["Joined", "badge-success"],
  REJECTED: ["Removed", "badge-danger"],
  WITHDRAWN: ["Left", "badge-neutral"],
};

const Empty = ({ children }) => <p className="card p-6 text-center text-sm text-muted">{children}</p>;
const call = (phone) => phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="text-brand hover:underline">{phone}</a>;

/** Super Admin: one student who has no school. */
export default function IndependentStudentDetails({ studentId }) {
  const [student, setStudent] = useState(null);
  const [tab, setTab] = useState("details");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/independent-students/${studentId}`, { cache: "no-store" });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.message || "Could not load the student.");
      setStudent(payload.data);
    } catch (failure) {
      setError(failure.message);
    }
  }, [studentId]);

  useEffect(() => {
    // Loading the student is this screen's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const done = async (message, failed) => {
    setError(failed ? message : "");
    setNotice(failed ? "" : message);
    await load();
  };

  return (
    <div className="space-y-4">
      <Link href="/admin/independent-students" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
        <ArrowLeft aria-hidden size={16} /> All students
      </Link>
      {error && <AlertBanner type="error" message={error} />}
      {notice && <AlertBanner type="success" message={notice} />}
      {!student && !error && <Empty>Loading…</Empty>}
      {student && <StudentView student={student} tab={tab} setTab={setTab} onDone={done} onWritingDeleted={load} />}
    </div>
  );
}

export function StudentView({ student, tab, setTab, onDone, onWritingDeleted }) {
  const tabs = [
    ["details", "Details", 0],
    ["events", "Events", student.events.length],
    ["certificates", "Certificates", student.certificates.length],
    ["writing", "Writing", student.writingCount],
    ["portfolio", "Portfolio", student.portfolio.length],
  ];
  return (
    <>
      <section className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <PersonPhoto name={student.name} url={student.photoUrl} size={72} />
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h1>{student.name}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            {student.grade}
            {student.status === "BLOCKED"
              ? <span className="badge badge-danger">Blocked</span>
              : <span className={`badge ${student.profilePublic ? "badge-success" : "badge-neutral"}`}>{student.profilePublic ? "Public profile" : "Private profile"}</span>}
          </p>
          {student.blockReason && <p className="mt-1 text-sm text-danger">{student.blockReason}</p>}
        </div>
        <IndependentStudentActions student={student} onDone={onDone} />
      </section>

      <div role="tablist" aria-label="About this student" className="flex flex-wrap gap-2">
        {tabs.map(([id, label, count]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`btn ${tab === id ? "btn-primary" : "btn-secondary"}`}>
            {label}{count > 0 && ` (${count})`}
          </button>
        ))}
      </div>

      {tab === "details" && <Details student={student} />}
      {tab === "events" && <Events rows={student.events} />}
      {tab === "certificates" && <Certificates rows={student.certificates} />}
      {tab === "writing" && <IndependentWritingList studentId={student.id} onDeleted={onWritingDeleted} />}
      {tab === "portfolio" && <Portfolio student={student} />}
    </>
  );
}

function Details({ student }) {
  const rows = [
    ["Praavyo ID", student.platformStudentId],
    ["Parent's phone", call(student.parentPhone) || "Not added"],
    ["Student's phone", call(student.phone)],
    ["Email", student.email && `${student.email}${student.emailConfirmed ? "" : " (not confirmed)"}`],
    ["School they wrote", student.schoolName],
    ["Joined", student.joinedAt && <AppDate value={student.joinedAt} />],
    ["Last sign-in", student.lastSignInAt && <AppDate value={student.lastSignInAt} />],
    ["Headline", student.headline],
  ].filter(([, value]) => value);
  return (
    <section className="card p-4">
      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0"><dt className="text-muted">{label}</dt><dd className="m-0 font-semibold text-ink [overflow-wrap:anywhere]">{value}</dd></div>
        ))}
      </dl>
      {student.bio && (
        <div className="mt-4 border-t border-line pt-4 text-sm">
          <p className="text-muted">About me</p>
          <p className="mt-1 whitespace-pre-line text-ink [overflow-wrap:anywhere]">{student.bio}</p>
        </div>
      )}
    </section>
  );
}

function Events({ rows }) {
  if (!rows.length) return <Empty>No events yet.</Empty>;
  return (
    <ul className="card m-0 list-none divide-y divide-line p-0">
      {rows.map((row) => {
        const [label, badge] = ENTRY[row.status] || ENTRY.PENDING;
        return (
          <li key={row.id} className="flex items-center justify-between gap-3 p-4 text-sm">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <Link href={`/admin/events/${row.eventId}/manage`} className="font-semibold text-ink hover:text-brand-strong">{row.title}</Link>
              {row.date && <span className="block text-muted"><AppDate value={row.date} /></span>}
            </span>
            <span className={`badge ${badge} shrink-0`}>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Certificates({ rows }) {
  if (!rows.length) return <Empty>No certificates yet.</Empty>;
  return (
    <ul className="card m-0 list-none divide-y divide-line p-0">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 p-4 text-sm">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block font-semibold text-ink">{row.title}</span>
            <span className="block text-muted">{row.organisation}{row.organisation && row.date && " · "}{row.date && <AppDate value={row.date} />}</span>
          </span>
          <Link href={row.url} className="btn btn-secondary btn-sm shrink-0">View</Link>
        </li>
      ))}
    </ul>
  );
}

function Portfolio({ student }) {
  if (!student.portfolio.length) {
    return student.portfolioPrivate
      ? <Empty><LockKeyhole aria-hidden size={16} className="mr-1.5 inline" />The student keeps their portfolio private.</Empty>
      : <Empty>Nothing in the portfolio yet.</Empty>;
  }
  return (
    <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
      {student.portfolio.map((entry) => (
        <li key={entry.id} className="card p-4 text-sm [overflow-wrap:anywhere]">
          <p className="flex flex-wrap items-center gap-2">
            <span className="badge badge-neutral">{entry.kind}</span>
            {entry.verified && <span className="badge badge-success"><BadgeCheck aria-hidden size={14} /> Verified</span>}
          </p>
          <p className="mt-2 font-semibold text-ink">{entry.title}</p>
          <p className="text-muted">{entry.organisation}{entry.organisation && entry.date && " · "}{entry.date && <AppDate value={entry.date} />}</p>
          {entry.description && <p className="mt-2 whitespace-pre-line text-body">{entry.description}</p>}
        </li>
      ))}
    </ul>
  );
}
