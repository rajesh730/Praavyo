"use client";

import { useCallback, useEffect, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import AppDate from "@/components/common/AppDate";
import WritingContent from "@/components/writing/WritingContent";
import { WritingCover } from "@/components/writing/WritingMedia";

/** Public writing by students without a school, or by one. Praavyo can delete it. */
export default function IndependentWritingList({ studentId = "", onDeleted }) {
  const [view, setView] = useState({ page: 1 });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/admin/student-writing?${new URLSearchParams(studentId ? { ...view, student: studentId } : view)}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not load the writing.");
      setData(payload.data);
      setError("");
    } catch (failure) {
      setError(failure.message);
    }
  }, [view, studentId]);

  useEffect(() => {
    // Fetching when the view changes is this screen's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const show = (change) => { setData(null); setNotice(""); setView(change); };

  const remove = async (writing) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/student-writing/${writing.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not delete the writing.");
      await load();
      setNotice(payload.message);
      onDeleted?.();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      {notice && <AlertBanner type="success" message={notice} />}

      {!data && !error && <p className="card p-6 text-center text-sm text-muted">Loading…</p>}
      {data?.items.length === 0 && <p className="card p-6 text-center text-sm text-muted">No public writing yet.</p>}

      {data?.items.map((writing) => {
        return (
          <article key={writing.id} className="card p-4">
            <h2 className="font-semibold text-ink [overflow-wrap:anywhere]">{writing.title}</h2>
            <p className="mt-0.5 text-sm text-muted">
              {writing.author.name} · {writing.author.grade} · {writing.author.platformStudentId} · <AppDate value={writing.postedAt} />
            </p>
            <div className="mt-3 max-h-96 overflow-y-auto rounded-card bg-surface-2 p-4 [overflow-wrap:anywhere]">
              <WritingCover coverImage={writing.coverImage} title={writing.title} className="mb-4" imageClassName="h-auto max-h-[26rem] w-full object-contain" />
              <WritingContent content={writing.content} />
            </div>
            <button type="button" className="btn btn-soft-danger btn-sm mt-3" disabled={busy} onClick={() => { setReason(""); setDeleting(writing); }}>Delete</button>
          </article>
        );
      })}

      {data && data.pages > 1 && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">Page {data.page} of {data.pages}</span>
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary btn-sm" disabled={data.page <= 1} onClick={() => show({ page: data.page - 1 })}>Previous</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={data.page >= data.pages} onClick={() => show({ page: data.page + 1 })}>Next</button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this writing?"
        message={deleting ? `“${deleting.title}” is removed for everyone, and ${deleting.author.name} is told.` : ""}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={() => remove(deleting)}
        onClose={() => setDeleting(null)}
      >
        <label className="mt-3 block">
          <span className="label">Reason (optional)</span>
          <textarea name="delete-reason" className="input w-full" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </ConfirmDialog>
    </div>
  );
}
