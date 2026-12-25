"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import ListTabs from "@pravyo/ui/listTabs";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { EmailLink, PhoneLink } from "@/components/shared/ContactLink";
import FactList from "@/components/shared/FactList";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import IndependentStudentActions from "@/components/admin/IndependentStudentActions";
import IndependentWritingList from "@/components/admin/IndependentWritingList";
import useAnswer from "@/lib/client/useAnswer";

const ENTRY = {
  PENDING: ["Waiting", "badge-warning"],
  APPROVED: ["Joined", "badge-success"],
  ENROLLED: ["Joined", "badge-success"],
  REJECTED: ["Removed", "badge-danger"],
  WITHDRAWN: ["Left", "badge-neutral"],
};

/** Super Admin: one student who has no school. */
export default function IndependentStudentDetails({ studentId }) {
  const { success, error: failed } = useNotification();
  const { answer, error, again } = useAnswer(`/api/admin/independent-students/${studentId}`);
  const [tab, setTab] = useState("ALL");
  const student = answer?.data;

  const done = (message, refused) => {
    (refused ? failed : success)(message);
    again();
  };

  return (
    <div className="space-y-4">
      {/* A phone has the way back in the bar above. */}
      <Link href="/admin/independent-students" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline max-lg:hidden">
        <ArrowLeft aria-hidden size={16} /> All students
      </Link>
      {error && <AlertBanner type="error" message={error} />}
      {!student && !error && <LoadingState title="Loading" message="" />}
      {student && <StudentView student={student} tab={tab} setTab={setTab} onDone={done} onWritingDeleted={again} />}
    </div>
  );
}

export function StudentView({ student, tab, setTab, onDone, onWritingDeleted }) {
  const tabs = [
    { key: "ALL", label: "Details" },
    { key: "events", label: "Events", count: student.events.length },
    { key: "certificates", label: "Certificates", count: student.certificates.length },
    { key: "writing", label: "Writing", count: student.writingCount },
    { key: "portfolio", label: "Portfolio", count: student.portfolio.length },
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

      <ListTabs label="About this student" tabs={tabs} active={tab} onChange={setTab} />

      {tab === "ALL" && <Details student={student} />}
      {tab === "events" && <Events rows={student.events} />}
      {tab === "certificates" && <Certificates rows={student.certificates} />}
      {tab === "writing" && <IndependentWritingList studentId={student.id} onDeleted={onWritingDeleted} />}
      {tab === "portfolio" && <Portfolio student={student} />}
    </>
  );
}

function Details({ student }) {
  const facts = [
    ["Praavyo ID", student.platformStudentId],
    ["Parent's phone", student.parentPhone ? <PhoneLink phone={student.parentPhone} /> : "Not added"],
    ["Student's phone", student.phone && <PhoneLink phone={student.phone} />],
    ["Email", student.email && <><EmailLink email={student.email} />{!student.emailConfirmed && " (not confirmed)"}</>],
    ["School they wrote", student.schoolName],
    ["Joined", student.joinedAt && <AppDate value={student.joinedAt} />],
    ["Last sign-in", student.lastSignInAt && <AppDate value={student.lastSignInAt} />],
    ["Headline", student.headline],
  ];
  return (
    <section className="card p-4">
      <FactList facts={facts} />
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
  return (
    <ul className="card m-0 list-none divide-y divide-line p-0">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-3 p-4 text-sm">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <span className="block font-semibold text-ink">{row.title}</span>
            <span className="block text-muted">{row.organisation}{row.organisation && row.date && "\u00a0· "}{row.date && <AppDate value={row.date} />}</span>
          </span>
          <Link href={row.url} className="btn btn-secondary btn-sm shrink-0">View</Link>
        </li>
      ))}
    </ul>
  );
}

function Portfolio({ student }) {
  return (
    <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
      {student.portfolio.map((entry) => (
        <li key={entry.id} className="card p-4 text-sm [overflow-wrap:anywhere]">
          <p className="flex flex-wrap items-center gap-2">
            <span className="badge badge-neutral">{entry.kind}</span>
            {entry.verified && <span className="badge badge-success"><BadgeCheck aria-hidden size={14} /> Verified</span>}
          </p>
          <p className="mt-2 font-semibold text-ink">{entry.title}</p>
          <p className="text-muted">{entry.organisation}{entry.organisation && entry.date && "\u00a0· "}{entry.date && <AppDate value={entry.date} />}</p>
          {entry.description && <p className="mt-2 whitespace-pre-line text-body">{entry.description}</p>}
        </li>
      ))}
    </ul>
  );
}
