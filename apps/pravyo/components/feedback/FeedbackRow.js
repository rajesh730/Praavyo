"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, MailOpen, Star } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import AppDate from "@/components/common/AppDate";
import DatedRow, { DatedRowText } from "@/components/shared/DatedRow";

const SENDERS = [["SCHOOL_ADMIN", "Schools"], ["STUDENT", "Students"], ["PARENT", "Parents"], ["TEACHER", "Teachers"]];
const KIND = { BUG: "Problem", SUGGESTION: "Suggestion", EXPERIENCE: "Experience", MISTAKE: "Mistake in a certificate or result" };

/** The inbox's tabs, as in Inquiries: "New" is part of the inbox, what is archived is not. */
export const feedbackTabs = (items) => {
  const count = (test) => items.filter(({ status }) => test(status)).length;
  return [
    { key: "ALL", label: "Inbox", count: count((status) => status !== "ARCHIVED") },
    { key: "NEW", label: "New", count: count((status) => status === "NEW") },
    { key: "ARCHIVED", label: "Archived", count: count((status) => status === "ARCHIVED"), outside: true },
  ];
};

/** Who sent it and from which grade; only the kinds that are there (ListSearch). */
export function feedbackFilters({ items, from, grade, onFrom, onGrade }) {
  const grades = [...new Set(items.map((item) => item.grade).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return [
    { name: "From everyone", value: from, onChange: onFrom, options: SENDERS.filter(([role]) => role === from || items.some((item) => item.submitterRole === role)) },
    { name: "All grades", value: grade, onChange: onGrade, options: grades.map((name) => [name, name]) },
  ];
}

/** Found by the start of any word: of the sender, the child or the title. */
export function matchingFeedback(items, { tab, from, grade, search }) {
  const term = search.trim().toLowerCase();
  return items.filter((item) =>
    (tab === "ALL" ? item.status !== "ARCHIVED" : item.status === tab)
    && (!from || item.submitterRole === from)
    && (!grade || item.grade === grade)
    && (!term || [item.submitterName, item.aboutStudentName, item.title].join(" ").toLowerCase().split(/\s+/).some((word) => word.startsWith(term))));
}

/** "Ram Karki, parent of Sita Karki · Grade 3"; a school by its name alone. */
function sentBy({ submitterName, submitterRole, aboutStudentName, grade, schoolName }, showSchool) {
  if (submitterRole === "SCHOOL_ADMIN") return submitterName || schoolName || "A school";
  const role = submitterRole === "TEACHER" ? "teacher" : submitterRole === "PARENT" ? `parent${aboutStudentName ? ` of ${aboutStudentName}` : ""}` : "student";
  return [[submitterName || "Someone", role].join(", "), grade, showSchool && schoolName].filter(Boolean).join("\u00a0· ");
}

/** A short answer the student reads in their account. Sent once. */
function Answer({ item, busy, onAnswer }) {
  const [text, setText] = useState("");
  if (item.answer) return <p className="mt-3 whitespace-pre-line rounded-control bg-surface-2 p-3 text-sm text-ink"><span className="block text-muted">Your answer</span>{item.answer}</p>;
  return (
    <form className="mt-3 space-y-2" onSubmit={(event) => { event.preventDefault(); onAnswer(text); }}>
      <label className="label" htmlFor={`answer-${item.id}`}>Answer the student</label>
      <textarea id={`answer-${item.id}`} className="input w-full" rows={2} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" className="btn btn-primary btn-sm" disabled={busy || text.trim().length < 2}>Send answer</button>
    </form>
  );
}

/** What one person wrote. Opening it shows the rest. `showSchool`: for Praavyo, who reads many schools. */
export function FeedbackRow({ item, open, busy = false, showSchool = false, onToggle, onStatus, onAnswer }) {
  const fresh = item.status === "NEW";
  const archived = item.status === "ARCHIVED";
  return (
    <DatedRow
      date={item.createdAt}
      tone={archived ? "muted" : "brand"}
      fresh={fresh}
      menu={(
        <OptionsMenu
          label={`Options for ${item.title}`}
          title={item.title}
          disabled={busy}
          options={[
            item.status === "REVIEWED" && { label: "Mark as new", icon: MailOpen, onSelect: () => onStatus("NEW") },
            archived
              ? { label: "Move back to the inbox", icon: ArchiveRestore, onSelect: () => onStatus("REVIEWED") }
              : { label: "Archive", icon: Archive, onSelect: () => onStatus("ARCHIVED") },
          ]}
        />
      )}
    >
      <DatedRowText title={item.title} text={item.message === item.title ? "" : item.message} open={open} onToggle={onToggle} hasMenu />
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {fresh && <span className="badge badge-brand">New</span>}
        {KIND[item.type] && <span className="badge badge-neutral">{KIND[item.type]}</span>}
        {item.rating > 0 && (
          <span className="inline-flex items-center gap-1 font-semibold text-ink" role="img" aria-label={`${item.rating} of 5 stars`}>
            <Star aria-hidden className="fill-current text-warning" /> {item.rating}
          </span>
        )}
        <span>{sentBy(item, showSchool)}</span>
      </p>
      {open && onAnswer && item.submitterRole === "STUDENT" && <Answer item={item} busy={busy} onAnswer={onAnswer} />}
      {open && <p className="mt-2 text-xs text-muted"><AppDate value={item.createdAt} mode="dateTime" /></p>}
    </DatedRow>
  );
}
