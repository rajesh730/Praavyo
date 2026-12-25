"use client";

import AppDate from "@/components/common/AppDate";

const some = (count, one, many) => (count > 0 ? `${count} ${count === 1 ? one : many}` : "");

/** A talent an organiser added: what it is, who added it and who uses it. */
export default function AddedTalentRow({ talent, busy = false, onStatus }) {
  const listed = talent.status === "ACTIVE";
  const used = [some(talent.studentProfiles, "student", "students"), some(talent.opportunities, "opportunity", "opportunities")].filter(Boolean).join("\u00a0· ");
  return (
    <li className="list-row">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
          {talent.label}
          {!listed && <span className="badge badge-neutral">Hidden</span>}
        </span>
        <span className="block text-sm text-muted">{talent.categoryLabel}&nbsp;· Added by {talent.addedBy}&nbsp;· <AppDate value={talent.createdAt} /></span>
        <span className="block text-sm text-muted">{used || "Not used yet"}</span>
      </span>
      <button type="button" disabled={busy} onClick={() => onStatus(talent, listed ? "HIDDEN" : "ACTIVE")} className="btn btn-secondary btn-sm shrink-0">
        {busy ? "Saving…" : listed ? "Hide" : "Restore"}
      </button>
    </li>
  );
}
