"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ExternalLink } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatDate, formatMonthYear } from "@/lib/nepaliDate";
import { KIND_OPTIONS } from "@/components/portfolio/MyPortfolio";

const KIND_LABEL = Object.fromEntries(KIND_OPTIONS);

async function fetchRequests() {
  const response = await fetch("/api/teacher/verifications", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Requests could not be loaded.");
  return payload.data?.requests || [];
}

/**
 * Portfolio entries students asked this teacher to verify. One tap confirms;
 * declining can carry a short note. The student hears the answer.
 */
export default function TeacherVerificationsPage() {
  const { calendar } = useCalendarPreference();
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState("");
  const [done, setDone] = useState("");

  const reload = useCallback(
    () => fetchRequests().then((rows) => { setRequests(rows); setError(""); }).catch((reason) => setError(reason.message)),
    []
  );

  useEffect(() => {
    let live = true;
    fetchRequests().then((rows) => live && setRequests(rows)).catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  const answer = async (request, decision) => {
    setBusyId(request.id);
    setError("");
    try {
      const response = await fetch(`/api/teacher/verifications/${request.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: notes[request.id] || "" }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your answer could not be saved.");
      setDone(decision === "VERIFY" ? `You verified "${request.title}" for ${request.studentName}.` : `You declined "${request.title}".`);
      await reload();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusyId("");
    }
  };

  const period = (row) => {
    const start = formatMonthYear(row.startDate, calendar);
    const end = formatMonthYear(row.endDate, calendar);
    return start && end && start !== end ? `${start} – ${end}` : start || end;
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <PageHeader
          icon={BadgeCheck}
          eyebrow="Teacher"
          title="Portfolio verifications"
          description="Students, current and former, ask you to confirm entries in their portfolio. Confirm only what you know to be true."
        />
        {error && <div className="mb-4"><AlertBanner type="error" title="Verifications" message={error} /></div>}
        {done && <p className="mb-4 rounded-control bg-success-soft px-3 py-2 text-sm text-ink">{done}</p>}

        {!requests && !error && <LoadingState title="Loading requests" message="Checking what students asked you to verify." />}

        {requests?.length === 0 && (
          <p className="card p-4 text-sm font-semibold text-muted">No requests waiting. When a student asks you, it appears here and in your bell.</p>
        )}

        {requests?.length > 0 && (
          <ul className="space-y-3">
            {requests.map((row) => (
              <li key={row.id} className="card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-muted">
                      {row.studentName}{row.studentGrade ? ` · ${row.studentGrade}` : ""}{row.schoolName ? ` · ${row.schoolName}` : ""}
                    </p>
                    <p className="mt-1 font-semibold text-ink">{row.title}</p>
                    <p className="text-sm text-muted">
                      {[KIND_LABEL[row.kind] || "Other", row.organisation, period(row)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {row.requestedAt && <span className="text-xs text-muted">Asked {formatDate(row.requestedAt, calendar)}</span>}
                </div>
                {row.description && <p className="mt-2 whitespace-pre-line text-sm text-body">{row.description}</p>}
                {row.link && (
                  <a href={row.link} target="_blank" rel="noopener noreferrer nofollow"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-strong">
                    <ExternalLink aria-hidden size={14} /> Open link
                  </a>
                )}
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <input
                    aria-label={`Note for ${row.studentName} (optional)`}
                    className="input min-w-0 flex-1"
                    maxLength={300}
                    placeholder="Note if you decline (optional)"
                    value={notes[row.id] || ""}
                    onChange={(event) => setNotes((current) => ({ ...current, [row.id]: event.target.value }))}
                    disabled={busyId === row.id}
                  />
                  <button type="button" onClick={() => answer(row, "VERIFY")} disabled={busyId === row.id} className="btn btn-primary btn-sm">
                    Verify
                  </button>
                  <button type="button" onClick={() => answer(row, "DECLINE")} disabled={busyId === row.id} className="btn btn-secondary btn-sm">
                    Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardLayout>
  );
}
