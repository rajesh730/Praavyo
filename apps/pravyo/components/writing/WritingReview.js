"use client";

import { useMemo, useState } from "react";
import AppDate from "@/components/common/AppDate";
import { markChanges } from "@/lib/writing/changes";
import { READERS } from "@/lib/writing/readers";

const WHO = { STUDENT: "Student", TEACHER: "Teacher", SCHOOL_ADMIN: "" };

/** The comments between the student and the school, oldest first. */
export function WritingComments({ comments = [], title = "Comments" }) {
  if (!comments.length) return null;
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h3 className="mb-3">{title}</h3>
      <ul className="m-0 list-none space-y-3 p-0">
        {comments.map(({ role, name, text, at }, index) => (
          <li key={index}>
            <p className="text-sm text-muted">
              <span className="font-semibold text-ink">{name || (role === "STUDENT" ? "Student" : "Your school")}</span>
              {WHO[role] && name && `, ${WHO[role].toLowerCase()}`}, <AppDate value={at} />
            </p>
            <p className="whitespace-pre-wrap break-words text-ink">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const MARK = { added: "bg-success-soft text-success no-underline", removed: "text-danger line-through" };

/** One text with what changed since the earlier one: old words crossed out, new words green. */
export function WritingChanges({ before, after, label }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide the changes" : label}</button>
      {open && <MarkedText before={before} after={after} />}
    </div>
  );
}

function MarkedText({ before, after }) {
  const text = useMemo(() => markChanges(before.content, after.content), [before, after]);
  const title = useMemo(() => (before.title === after.title ? null : markChanges(before.title, after.title)), [before, after]);
  const show = (parts) => parts.map(({ kind, text: words }, index) => {
    if (kind === "same") return <span key={index}>{words}</span>;
    const Tag = kind === "added" ? "ins" : "del";
    return <Tag key={index} className={MARK[kind]}>{words}</Tag>;
  });
  return (
    <div className="mt-3 rounded-card border border-line bg-surface p-4 text-ink">
      {title && <p className="mb-2 font-semibold">{show(title)}</p>}
      <p className="whitespace-pre-wrap break-words leading-7">{show(text)}</p>
    </div>
  );
}

/** One question with its answers as large rows: who can read it. */
export function ReadersChoice({ name, legend = "Who can read it?", options, value, onChange }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="label">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map(({ id, title = READERS[id]?.name, about = READERS[id]?.about }) => (
          <label key={id} className={`flex cursor-pointer items-start gap-3 rounded-control border p-3 ${value === id ? "border-brand bg-brand-soft" : "border-line bg-surface"}`}>
            <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} className="mt-1 h-4 w-4 accent-[var(--color-brand)]" />
            <span className="min-w-0"><span className="block font-semibold text-ink">{title}</span><span className="block text-sm text-muted">{about}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
