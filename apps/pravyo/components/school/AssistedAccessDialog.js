"use client";

import { readJson } from "@/lib/client/readJson";
import { useState } from "react";
import { createPortal } from "react-dom";
import { X as FaTimes, Printer as FaPrint } from "lucide-react";
import Glyph from "@/components/ui/Glyph";
import AppDate from "@/components/common/AppDate";

/**
 * School-Assisted Parent View (§22, §55).
 *
 * For the guardian who comes to the office because they have no device. Staff
 * verify them in person, record why, and show the child's record on the school
 * screen.
 *
 * The reason field is required and the in-person verification is an explicit
 * checkbox, not a formality — both are what turn this from "a button that
 * shows any parent's data" into an auditable, deliberate act. The API refuses
 * without a reason.
 *
 * The staff member is never signed in as the parent. This renders a read-only
 * projection returned by the server.
 */
export default function AssistedAccessDialog({
  studentId,
  studentName,
  linkId,
  guardianName,
  onClose,
}) {
  const [reason, setReason] = useState("");
  const [verified, setVerified] = useState(false);
  const [state, setState] = useState({ loading: false, data: null, error: "" });

  const open = async () => {
    setState({ loading: true, data: null, error: "" });
    try {
      const res = await fetch("/api/school/assisted-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, linkId, reason }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not open view");
      setState({ loading: false, data: json.data, error: "" });
    } catch (err) {
      setState({ loading: false, data: null, error: err.message });
    }
  };

  // Directly under <body>, so it can be printed without the page behind it.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Assisted parent view"
      className="print-alone fixed inset-0 z-50 overflow-y-auto bg-surface"
    >
      <header className="no-print sticky top-0 flex items-center gap-2 border-b border-line bg-surface px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="btn-icon btn-ghost flex items-center justify-center"
        >
          <FaTimes aria-hidden="true" className="h-5 w-5" />
        </button>
        <p className="flex-1 font-semibold text-ink">
          Assisted Parent View
        </p>
        {state.data ? (
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-primary flex items-center gap-2"
          >
            <FaPrint aria-hidden="true" className="h-3.5 w-3.5" />
            Print
          </button>
        ) : null}
      </header>

      <div className="mx-auto max-w-2xl px-5 py-6">
        {!state.data ? (
          <div className="space-y-4">
            <div className="rounded-card border border-warning-line bg-warning-soft p-4">
              <p className="text-sm font-semibold text-warning">
                Before you continue
              </p>
              <p className="mt-1 text-sm text-warning">
                Only open this view for <strong>{guardianName}</strong> after you
                have confirmed their identity in person. This access is recorded.
              </p>
            </div>

            <div>
              <label
                htmlFor="reason"
                className="block text-sm font-semibold text-ink"
              >
                Why are you opening this view?
              </label>
              <input
                id="reason"
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Guardian visited the office, no smartphone"
                className="input mt-1.5 w-full"
              />
            </div>

            <label className="flex items-start gap-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={verified}
                onChange={(event) => setVerified(event.target.checked)}
                className="mt-1 h-5 w-5"
              />
              I have checked this guardian&apos;s identity in person.
            </label>

            {state.error ? (
              <p className="rounded-card bg-danger-soft px-4 py-3 text-sm text-danger">
                {state.error}
              </p>
            ) : null}

            <button
              type="button"
              disabled={!reason.trim() || !verified || state.loading}
              onClick={open}
              className="btn btn-primary w-full"
            >
              {state.loading ? "Opening…" : `Open ${studentName}'s record`}
            </button>
          </div>
        ) : (
          <AssistedView data={state.data} />
        )}
      </div>
    </div>,
    document.body,
  );
}

function AssistedView({ data }) {
  const { child, guardian, journey } = data;
  return (
    <article>
      <h2 className="text-xl">{child.name}</h2>
      <p className="text-sm text-muted">{[child.grade, child.rollNumber && `Roll ${child.rollNumber}`].filter(Boolean).join("\u00a0· ")}</p>

      {!journey ? (
        <p className="mt-4 rounded-card bg-surface-2 px-4 py-3 text-sm">Results and progress are turned off for {guardian.name}.</p>
      ) : journey.entries.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Nothing recorded yet.</p>
      ) : (
        <ul className="card mt-4 list-none divide-y divide-line overflow-hidden p-0">
          {journey.entries.map((entry) => (
            <li key={entry.id} className="flex items-start gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold text-ink"><Glyph emoji={entry.emoji} className="mr-1.5 inline align-[-2px]" />{entry.title}</span>
                {entry.school?.name && <span className="block break-words text-xs text-muted">{entry.school.name}</span>}
              </span>
              <span className="shrink-0 pt-0.5 text-xs text-muted"><AppDate value={entry.date} /></span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-muted">
        Shown to {guardian.name} ({relationshipLabel(guardian.relationshipType)}) by {data.viewedBy}, <AppDate value={data.viewedAt} mode="dateTime" />. This view is recorded.
      </p>
    </article>
  );
}

function relationshipLabel(value) {
  if (!value) return "Guardian";
  return String(value)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
