"use client";

import { useState } from "react";
import { Award, Ban, ChevronDown, Download, Eye, Medal, RefreshCw, SquarePen, Trophy, UserRound } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import { useDashboardLink } from "@/components/dashboard/DashboardLinkProvider";
import { PLACE_NAMES } from "@/lib/events/resultRows";

const LOOK = {
  WINNER: { icon: Trophy, className: "bg-warning-soft text-warning" },
  RUNNER_UP: { icon: Medal, className: "bg-brand-soft text-brand" },
  THIRD_PLACE: { icon: Medal, className: "bg-brand-soft text-brand" },
  FINALIST: { icon: Award, className: "bg-brand-soft text-brand" },
};
const PLAIN = { icon: UserRound, className: "bg-surface-2 text-muted" };

const viewOf = (certificate) => `/certificates/${certificate.id}?preview=1`;

/** What can be done with one certificate, by someone who may (or may not) change it. */
export function certificateOptions(certificate, { canEdit, onOpen, onEditName, onChangeStatus }) {
  const { id, issued, revoked } = certificate;
  if (!id) return [];
  return [
    { label: "View certificate", icon: Eye, onSelect: () => onOpen(viewOf(certificate)) },
    issued && { label: "Download", icon: Download, onSelect: () => onOpen(`/certificates/${id}?download=pdf`) },
    canEdit && { label: "Change the name", icon: SquarePen, onSelect: () => onEditName(certificate) },
    canEdit && (issued || revoked) && { label: "Give a new code", icon: RefreshCw, onSelect: () => onChangeStatus(certificate, "reissue") },
    canEdit && issued && !revoked && { label: "Revoke certificate", icon: Ban, onSelect: () => onChangeStatus(certificate, "revoke"), danger: true },
  ];
}

function CertificateName({ certificate, children }) {
  return certificate.id
    ? <a href={viewOf(certificate)} className="font-semibold text-ink hover:text-brand-strong">{children}</a>
    : <span className="font-semibold text-ink">{children}</span>;
}

function CertificateMenu({ certificate, name, canEdit, onEditName, onChangeStatus }) {
  const onOpen = useDashboardLink();
  const options = certificateOptions(certificate, { canEdit, onOpen, onEditName, onChangeStatus }).filter(Boolean);
  if (options.length === 0) return null;
  return <OptionsMenu label={`Certificate of ${name}`} title={name} options={options} className="btn-icon btn-ghost btn-sm shrink-0" />;
}

function ResultRow({ row, showSchool, ...can }) {
  const [open, setOpen] = useState(false);
  const { icon: Icon, className } = LOOK[row.place] || PLAIN;
  const { certificate, members } = row;
  const place = LOOK[row.place]
    ? <strong className="font-semibold text-ink">{PLACE_NAMES[row.place]}</strong>
    : PLACE_NAMES[row.place] || "Did not attempt";
  return (
    <li>
      <div className="flex items-center gap-3 px-3.5 py-2.5 sm:px-4">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${className}`}><Icon aria-hidden size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="break-words leading-snug"><CertificateName certificate={certificate}>{row.name}</CertificateName></p>
          <p className="break-words text-sm text-muted">
            {place}
            {[row.round > 0 && `Round ${row.round}`, showSchool && row.school].filter(Boolean).map((part) => `\u00a0· ${part}`)}
          </p>
          {certificate.id && certificate.name !== row.name && <p className="break-words text-sm text-muted">On the certificate: {certificate.name}</p>}
          {certificate.revoked && <p className="break-words text-sm font-medium text-danger">Revoked{certificate.reason && `: ${certificate.reason}`}</p>}
          {members.length > 0 && (
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-brand">
              {members.length} member{members.length === 1 ? "" : "s"}
              <ChevronDown aria-hidden size={16} className={open ? "rotate-180" : ""} />
            </button>
          )}
        </div>
        <CertificateMenu certificate={certificate} name={row.name} {...can} />
      </div>
      {open && (
        <ul className="m-0 list-none divide-y divide-line border-t border-line bg-surface-2 p-0 pl-14">
          {members.map((member) => (
            <li key={member.id} className="flex min-h-12 items-center gap-3 px-3.5 py-1.5 sm:px-4">
              <span className="min-w-0 flex-1 break-words text-sm">
                <CertificateName certificate={member}>{member.name}</CertificateName>
                {member.revoked && <span className="block font-medium text-danger">Revoked</span>}
              </span>
              <CertificateMenu certificate={member} name={member.name} {...can} />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Everyone who gets a certificate: place, round, and the certificate itself. */
export function EventResultList({ rows, canEdit, onEditName, onChangeStatus }) {
  const [shown, more] = useShowMore(rows);
  const showSchool = new Set(rows.map(({ school }) => school)).size > 1;
  return (
    <div>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {shown.map((row) => <ResultRow key={row.key} row={row} showSchool={showSchool} canEdit={canEdit} onEditName={onEditName} onChangeStatus={onChangeStatus} />)}
      </ul>
      {more}
    </div>
  );
}
