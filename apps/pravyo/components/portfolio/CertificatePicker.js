"use client";

import { useState } from "react";
import { Award } from "lucide-react";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import usePortfolioCertificates from "@/lib/client/usePortfolioCertificates";
import { formatMonthYear } from "@/lib/shared/nepaliDate";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";

/** Tick Praavyo certificates to add; each entry fills itself in. */
export default function CertificatePicker({ onDone, onCancel }) {
  const { calendar } = useCalendarPreference();
  const { certificates, error, busy, add } = usePortfolioCertificates();
  const [chosen, setChosen] = useState([]);
  const toggle = (id) => setChosen((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  const submit = async () => { if (await add(chosen)) onDone(chosen.length); };

  return (
    <div className="space-y-3 rounded-card border border-line-strong bg-surface-2 p-4">
      <h3 className="font-semibold text-ink">My certificates</h3>
      {!certificates && !error && <div role="status" aria-label="Loading" className="skeleton h-16 rounded-card" />}
      {certificates?.length === 0 && <p className="text-sm text-muted">No certificates yet.</p>}
      {certificates?.length > 0 && (
        <ul className="divide-y divide-line rounded-card border border-line bg-surface">
          {certificates.map((row) => (
            <li key={row.id}>
              <label className={`flex items-center gap-3 p-3 ${row.added ? "" : "cursor-pointer"}`}>
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={row.added || chosen.includes(row.id)} disabled={row.added || busy} onChange={() => toggle(row.id)} />
                <Award aria-hidden size={20} className="shrink-0 text-warning" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{row.title}</span>
                  <span className="block text-sm text-muted">{[portfolioKindLabel(row), row.organisation, row.date && formatMonthYear(row.date, calendar)].filter(Boolean).join("\u00a0· ")}</span>
                </span>
                {row.added && <span className="badge badge-success text-xs">Added</span>}
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={submit} disabled={busy || !chosen.length} className="btn btn-primary btn-sm">{busy ? "Adding..." : chosen.length > 1 ? `Add ${chosen.length}` : "Add"}</button>
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary btn-sm">Cancel</button>
      </div>
    </div>
  );
}
