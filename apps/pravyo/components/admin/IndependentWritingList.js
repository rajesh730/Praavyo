"use client";

import { useState } from "react";
import { Feather, Trash2 } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import PaginationControls from "@/components/shared/PaginationControls";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import WritingCard from "@/components/writing/WritingCard";
import WritingReader from "@/components/writing/WritingReader";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";

export function WritingList({ items, onOpen }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {items.map((writing) => <WritingCard key={writing.id} article={{ ...writing, authorStudent: writing.author, publishedAt: writing.postedAt }} badge={writing.toRead ? "To read" : ""} onOpen={() => onOpen(writing)} />)}
    </div>
  );
}

/** The public writing of one student without a school. Praavyo reads it, and can delete it. */
export default function IndependentWritingList({ studentId, onDeleted }) {
  const { success, error: failed } = useNotification();
  const [page, setPage] = useState(1);
  const { answer, error, loading, again } = useAnswer(`/api/admin/student-writing?${new URLSearchParams({ page, student: studentId })}`);
  const [open, setOpen] = useState(null);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { items = [], pages = 1 } = answer?.data || {};

  /** Opening a piece is reading it; if that is not saved, it stays "To read". */
  const read = (writing) => {
    setOpen(writing);
    if (writing.toRead) sendJson("POST", `/api/admin/student-writing/${writing.id}`, { postedAt: writing.postedAt }).then(again, () => {});
  };

  const remove = async () => {
    setBusy(true);
    try {
      const { message } = await sendJson("DELETE", `/api/admin/student-writing/${open.id}`, { reason });
      success(message);
      setOpen(null);
      again();
      onDeleted?.();
    } catch (refusal) {
      failed(refusal.message);
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      {!answer && !error && <LoadingState title="Loading writing" message="" />}
      {answer && items.length === 0 && <div className="card"><EmptyState icon={Feather} title="No public writing yet" /></div>}
      <div aria-busy={loading} className={loading ? "opacity-60" : ""}>
        <WritingList items={items} onOpen={read} />
        <PaginationControls currentPage={page} totalPages={pages} onPageChange={setPage} />
      </div>

      {open && (
        <WritingReader
          writing={open}
          about={<>{[open.author.name, open.author.grade, open.author.platformStudentId].filter(Boolean).join("\u00a0· ")}&nbsp;· <AppDate value={open.postedAt} /></>}
          footer={<button type="button" className="btn btn-soft-danger" onClick={() => { setReason(""); setAsking(true); }}><Trash2 aria-hidden /> Delete</button>}
          onClose={() => setOpen(null)}
        />
      )}
      <ConfirmDialog
        open={asking}
        title="Delete this writing?"
        message={open ? `“${open.title}” is removed for everyone, and ${open.author.name} is told.` : ""}
        confirmLabel="Delete"
        busy={busy}
        onConfirm={remove}
        onClose={() => setAsking(false)}
      >
        <label className="mt-3 block">
          <span className="label">Reason <span className="font-normal text-muted">(optional)</span></span>
          <textarea name="delete-reason" className="input w-full" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </ConfirmDialog>
    </div>
  );
}
