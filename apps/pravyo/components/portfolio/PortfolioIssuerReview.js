"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleX, Shield } from "lucide-react";
import Input from "@/components/ui/Input";
import AppDate from "@/components/common/AppDate";
import { KIND_OPTIONS } from "./MyPortfolio";

const KIND_LABEL = Object.fromEntries(KIND_OPTIONS);

function Field({ label, children }) {
  return (
    <div className="card p-3">
      <p className="text-2xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1 text-sm font-semibold text-ink">{children || "—"}</div>
    </div>
  );
}

/** The organisation confirms or declines one portfolio entry. */
export default function PortfolioIssuerReview({ token }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");

  useEffect(() => {
    let live = true;
    fetch(`/api/portfolio/verify/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "This link is not valid.");
        if (live) setData(payload.data);
      })
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, [token]);

  const answer = async (decision) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/portfolio/verify/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, name, note }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your answer could not be saved.");
      setResult(payload.message);
      setData((current) => ({ ...current, status: payload.data?.status }));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const entry = data?.entry;
  return (
    <>
      <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-brand-soft text-2xl text-brand">
          <Shield aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-ink">Confirm a portfolio record</h1>
        {data?.ownerName && (
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            <span className="font-semibold text-ink">{data.ownerName}</span> added this to their Praavyo portfolio and asked
            {data.issuerName ? ` ${data.issuerName}` : " you"} to confirm it.
          </p>
        )}
      </div>

      {error && (
        <section className="mt-4 flex items-start gap-3 rounded-card border border-danger-line bg-danger-soft p-4">
          <CircleX aria-hidden className="mt-0.5 text-xl text-danger" />
          <p className="text-sm font-semibold text-danger">{error}</p>
        </section>
      )}

      {!data && !error && <p className="mt-6 text-center text-sm text-muted">Opening the request…</p>}

      {entry && (
        <section className="card mt-4 overflow-hidden">
          <div className="grid gap-3 p-4 sm:grid-cols-2">
            <Field label="Record">{entry.title}</Field>
            <Field label="Type">{KIND_LABEL[entry.kind] || "Other"}</Field>
            <Field label="Organisation">{entry.organisation}</Field>
            <Field label="When">
              {entry.startDate ? <AppDate value={entry.startDate} /> : null}
              {entry.endDate ? <> – <AppDate value={entry.endDate} /></> : null}
            </Field>
            {entry.description && (
              <div className="sm:col-span-2"><Field label="What they did"><span className="whitespace-pre-line font-normal">{entry.description}</span></Field></div>
            )}
          </div>

          {data.status === "REQUESTED" && !result && (
            <div className="space-y-3 border-t border-line p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Your name (optional)" name="issuer-person" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} disabled={busy} />
                <Input label="Note (optional)" name="issuer-note" value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} disabled={busy} />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => answer("VERIFY")} disabled={busy} className="btn btn-primary inline-flex items-center gap-1.5">
                  <CircleCheck aria-hidden size={16} /> Yes, this is true
                </button>
                <button type="button" onClick={() => answer("DECLINE")} disabled={busy} className="btn btn-secondary inline-flex items-center gap-1.5">
                  <CircleX aria-hidden size={16} /> I cannot confirm this
                </button>
              </div>
            </div>
          )}

          {(result || data.status !== "REQUESTED") && (
            <div className="border-t border-line bg-surface-2 p-4 text-sm font-semibold text-ink">
              {result ||
                (data.status === "VERIFIED"
                  ? `This record was confirmed${data.decidedByName ? ` by ${data.decidedByName}` : ""}.`
                  : data.status === "DECLINED"
                    ? "This record was marked as not confirmed."
                    : data.status === "EXPIRED"
                      ? "This link has expired. Ask the person to send a new request."
                      : "This request was withdrawn.")}
            </div>
          )}
        </section>
      )}
    </>
  );
}
