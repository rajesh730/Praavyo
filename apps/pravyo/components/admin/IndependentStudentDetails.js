"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { EmailLink, PhoneLink } from "@/components/shared/ContactLink";
import FactList from "@/components/shared/FactList";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import IndependentStudentActions from "@/components/admin/IndependentStudentActions";
import IndependentWritingList from "@/components/admin/IndependentWritingList";
import { usePhotoDecision } from "@/components/student/StudentPhotoReview";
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
      {student && <StudentView student={student} onDone={done} onChanged={again} />}
    </div>
  );
}

/** Everything about the student on one page, each part always in the same place. */
export function StudentView({ student, onDone, onChanged }) {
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

      <Details student={student} />
      <Part title="Photos" count={student.photos.length} none="No photos yet"><Photos student={student} onDecided={onChanged} /></Part>
      <Part title="Writing" count={student.writingCount} none="No public writing yet"><IndependentWritingList studentId={student.id} onDeleted={onChanged} /></Part>
      <Part title="Events" count={student.events.length} none="No events joined yet"><Events rows={student.events} /></Part>
      <Part title="Certificates" count={student.certificates.length} none="No certificates yet"><Certificates rows={student.certificates} /></Part>
      <Part title="Portfolio" count={student.portfolio.length} none={student.profilePublic ? "Nothing in the portfolio yet" : "Not shown while the profile is private"}><Portfolio student={student} /></Part>
      <Part title="Recent activity" count={student.activity.length} showCount={false} none="No activity yet"><Activity rows={student.activity} /></Part>
    </>
  );
}

function Part({ title, count, showCount = true, none, children }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold text-ink">{title} {showCount && count > 0 && <span className="font-medium text-muted">{count}</span>}</h2>
      {count > 0 ? children : <p className="card px-4 py-3 text-sm text-muted">{none}</p>}
    </section>
  );
}

const PHOTO_STATE = { PENDING: ["Waiting", "badge-warning"], RETURNED: ["Returned", "badge-neutral"] };

function Photos({ student, onDecided }) {
  const rows = student.photos;
  const { busy, dialog, approve, askReturn } = usePhotoDecision(onDecided);
  const [open, setOpen] = useState(null);
  const [shown, more] = useShowMore(rows, 12);
  const decision = (photo) => ({ studentId: student.id, assetId: photo.assetId, name: student.name });
  return (
    <>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((photo, index) => {
          const [state, badge] = PHOTO_STATE[photo.state] || [];
          return (
            <li key={`${photo.url}-${index}`} className="card overflow-hidden text-sm">
              <button type="button" onClick={() => setOpen(photo)} aria-label={`Open ${photo.label}`} className="block w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" loading="lazy" decoding="async" className="aspect-square w-full bg-surface-2 object-cover" />
              </button>
              <div className="p-3">
                <p className="line-clamp-2 font-semibold text-ink [overflow-wrap:anywhere]">{photo.label}</p>
                {photo.from && <p className="text-muted">{photo.from}</p>}
                {state && <span className={`badge ${badge} mt-1`}>{state}</span>}
                {photo.state === "PENDING" && student.newPhoto && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary btn-sm flex-1" disabled={busy} onClick={() => approve([decision(photo)])}>Approve</button>
                    <button type="button" className="btn btn-soft-danger btn-sm flex-1" disabled={busy} onClick={() => askReturn(decision(photo))}>Return</button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {more}
      {dialog}
      {open && (
        <Modal title={open.label} about={open.reason || open.from} size="lg" onClose={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={open.url} alt={open.label} className="mx-auto max-h-[70dvh] max-w-full object-contain" />
        </Modal>
      )}
    </>
  );
}

function Activity({ rows }) {
  const [shown, more] = useShowMore(rows, 10);
  return (
    <>
      <ul className="card m-0 list-none divide-y divide-line p-0">
        {shown.map((row) => (
          <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-3 text-sm">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className={`font-medium ${row.failed ? "text-danger" : "text-ink"}`}>{row.what}</span>
              {row.about && <span className="text-muted">{"\u00a0· "}{row.about}</span>}
            </span>
            <span className="text-muted"><AppDate value={row.at} mode="dateTime" /></span>
          </li>
        ))}
      </ul>
      {more}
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
    ["Talents", student.talents.join(", ")],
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
          {entry.skills.length > 0 && <p className="mt-2 text-muted">Skills: {entry.skills.join(", ")}</p>}
          {(entry.link || entry.videoUrl) && (
            <p className="mt-2 flex flex-wrap gap-x-4 font-semibold">
              {entry.link && <a href={entry.link} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Open link</a>}
              {entry.videoUrl && <a href={entry.videoUrl} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Watch video</a>}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
