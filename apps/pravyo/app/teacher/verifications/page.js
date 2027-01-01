"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import EmptyState from "@/components/shared/EmptyState";
import VerificationRequest from "@/components/teacher/VerificationRequest";
import RecommendationRequests from "@/components/teacher/RecommendationRequests";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

async function fetchRequests() {
  const response = await fetch("/api/teacher/verifications", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Requests could not be loaded.");
  return payload.data?.requests || [];
}

/**
 * Portfolio entries students asked this teacher to verify. One tap confirms;
 * declining asks for a short note first. The student hears the answer.
 */
export default function TeacherVerificationsPage() {
  const { calendar } = useCalendarPreference();
  const recommend = useAnswer("/api/teacher/recommendations");
  const toWrite = recommend.answer?.data.requests || [];
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [declining, setDeclining] = useState(null);
  const [note, setNote] = useState("");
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
        body: JSON.stringify({ decision, note: decision === "DECLINE" ? note : "" }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your answer could not be saved.");
      setDone(decision === "VERIFY" ? `You verified "${request.title}" for ${request.studentName}.` : `You declined "${request.title}".`);
      await reload();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusyId("");
      setDeclining(null);
      setNote("");
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <h1 className="sr-only">Verifications</h1>
        {error && <div className="mb-4"><AlertBanner type="error" title="Verifications" message={error} /></div>}
        {done && <p role="status" className="mb-4 rounded-control bg-success-soft px-3 py-2 text-sm text-ink">{done}</p>}

        {!requests && !error && <LoadingState title="Loading requests" message="Checking what students asked you to verify." />}

        {recommend.error && <div className="mb-4"><AlertBanner type="error" message={recommend.error} /></div>}
        {toWrite.length > 0 && <RecommendationRequests requests={toWrite} onDone={(text) => { setDone(text); recommend.again(); }} />}

        {requests?.length === 0 && recommend.answer && toWrite.length === 0 && (
          <div className="card"><EmptyState icon={BadgeCheck} title="No requests" description="When a student asks you to confirm something or write about them, it appears here and in your bell." /></div>
        )}

        {requests?.length > 0 && (
          <>
            <p className="mb-3 text-sm text-muted">Confirm only what you know to be true.</p>
            <ul className="m-0 list-none space-y-3 p-0">
              {requests.map((row) => (
                <VerificationRequest key={row.id} request={row} calendar={calendar} busy={busyId === row.id}
                  onVerify={() => answer(row, "VERIFY")} onDecline={() => setDeclining(row)} />
              ))}
            </ul>
          </>
        )}
      </div>

      <ConfirmDialog open={Boolean(declining)} title={`Decline “${declining?.title}”?`} message={`${declining?.studentName} is told.`} confirmLabel="Decline"
        busy={Boolean(busyId)} onConfirm={() => answer(declining, "DECLINE")} onClose={() => { setDeclining(null); setNote(""); }}>
        <label className="mt-3 block">
          <span className="label">Note to the student (optional)</span>
          <input className="input w-full" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
      </ConfirmDialog>
    </DashboardLayout>
  );
}
