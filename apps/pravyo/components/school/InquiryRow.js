"use client";

import { Archive, ArchiveRestore, Mail, MailOpen, Phone } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import DatedRow, { DatedRowText } from "@/components/shared/DatedRow";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatRelativeDateTime } from "@/lib/shared/nepaliDate";

/** The inbox's tabs. "New" is part of the inbox; what is archived is not. */
export const inquiryTabs = (counts) => [
  { key: "ALL", label: "Inbox", count: (counts.NEW || 0) + (counts.READ || 0) },
  { key: "NEW", label: "New", count: counts.NEW || 0 },
  { key: "ARCHIVED", label: "Archived", count: counts.ARCHIVED || 0, outside: true },
];

/** Where they came from and what they are; only the kinds that are there (ListSearch). */
export function inquiryFilters({ sources, types, source, type, onSource, onType }) {
  const offered = (counts, chosen, names) => names.filter(([key]) => counts[key] > 0 || key === chosen);
  return [
    { name: "All sources", value: source, onChange: onSource, options: offered(sources, source, [["WEBSITE", "From the website"], ["PRAAVYO", "From Praavyo"]]) },
    { name: "All types", value: type, onChange: onType, options: offered(types, type, [["GENERAL", "Questions"], ["ADMISSION", "Admission"]]) },
  ];
}

/** The student's details on an admission application. */
function AdmissionDetails({ admission, guardian }) {
  const rows = [
    ["Student", admission.studentName],
    ["Applying for", admission.grade],
    ["Academic year", admission.forNextYear ? "Next year (sent while admissions were closed)" : admission.academicYear],
    ["Date of birth", admission.dateOfBirth],
    ["Gender", admission.gender],
    ["Previous school", admission.previousSchool],
    ["Parent / guardian", [guardian, admission.guardianRelation && `(${admission.guardianRelation})`].filter(Boolean).join(" ")],
    ["Address", admission.address],
  ].filter(([, value]) => value);
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-control bg-surface-2 p-3 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="min-w-0 break-words font-semibold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One question or admission application. Opening it shows the rest and how to answer. */
export function InquiryRow({ inquiry, open, busy = false, onToggle, onStatus }) {
  const { calendar } = useCalendarPreference();
  const fresh = inquiry.status === "NEW";
  const archived = inquiry.status === "ARCHIVED";
  // The badge already says that it is an admission.
  const title = inquiry.type === "ADMISSION" ? inquiry.subject.replace(/^Admission:\s*/i, "") : inquiry.subject;
  const badges = [
    fresh && ["New", "badge-brand"],
    inquiry.type === "ADMISSION" && ["Admission", "badge-success"],
    inquiry.admission?.forNextYear && ["Next year", "badge-warning"],
    inquiry.source === "WEBSITE" && ["Website", "badge-neutral"],
  ].filter(Boolean);
  return (
    <DatedRow
      date={inquiry.createdAt}
      tone={archived ? "muted" : "brand"}
      fresh={fresh}
      menu={(
        <OptionsMenu
          label={`Options for ${title}`}
          title={title}
          disabled={busy}
          options={[
            inquiry.status === "READ" && { label: "Mark as new", icon: MailOpen, onSelect: () => onStatus("NEW") },
            archived
              ? { label: "Move back to the inbox", icon: ArchiveRestore, onSelect: () => onStatus("READ") }
              : { label: "Archive", icon: Archive, onSelect: () => onStatus("ARCHIVED") },
          ]}
        />
      )}
    >
      <DatedRowText title={title} text={inquiry.message} open={open} onToggle={onToggle} hasMenu />
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {badges.map(([text, tone]) => <span key={text} className={`badge ${tone}`}>{text}</span>)}
        <span>{inquiry.name}</span>
      </p>
      {open && (
        <>
          {inquiry.admission && <AdmissionDetails admission={inquiry.admission} guardian={inquiry.name} />}
          <p className="mt-2 break-words text-xs text-muted">
            {[inquiry.email, inquiry.phone].filter(Boolean).join("\u00a0· ")}
            {"\u00a0· "}<span lang={calendar === "BS" ? "ne" : undefined}>{formatRelativeDateTime(inquiry.createdAt, calendar)}</span>
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`tel:${inquiry.phone.replace(/[^\d+]/g, "")}`} className="btn btn-primary btn-sm"><Phone aria-hidden /> Call {inquiry.phone}</a>
            {inquiry.email && (
              <a href={`mailto:${inquiry.email}?subject=${encodeURIComponent(`Re: ${inquiry.subject}`)}`} className="btn btn-secondary btn-sm"><Mail aria-hidden /> Reply by email</a>
            )}
          </div>
        </>
      )}
    </DatedRow>
  );
}
