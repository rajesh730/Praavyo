"use client";

import { useState } from "react";
import { Check, CheckCircle2, Undo2 } from "lucide-react";
import { useNotification } from "@/components/notifications/NotificationSystem";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";

const REASONS = ["The face is not clear.", "This is not a photo of you.", "More than one person is in the photo.", "This photo is not suitable for a school profile."];
const itemOf = ({ studentId, assetId }) => ({ studentId, assetId });

/** Approve or return photos: `dialog` asks why before one goes back. `after` each decision. */
export function usePhotoDecision(after) {
  const { success, error: failed } = useNotification();
  const [busy, setBusy] = useState(false);
  const [returning, setReturning] = useState(null);
  const [reason, setReason] = useState(REASONS[0]);

  const decide = async (action, photos) => {
    setBusy(true);
    try {
      success((await sendJson("POST", "/api/student-photos", { action, reason, items: photos.map(itemOf) })).message);
    } catch (refusal) {
      failed(refusal.message);
    }
    after();
    setReturning(null);
    setBusy(false);
  };

  const dialog = (
    <ConfirmDialog
      open={Boolean(returning)}
      title={`Return ${returning?.name || "this"}'s photo?`}
      confirmLabel="Return"
      busy={busy}
      onConfirm={() => decide("RETURN", [returning])}
      onClose={() => setReturning(null)}
    >
      <fieldset className="mt-3 space-y-2">
        <legend className="label">What should the student change?</legend>
        {REASONS.map((text) => (
          <label key={text} className="flex items-center gap-2 text-sm text-ink">
            <input type="radio" name="photo-return-reason" checked={reason === text} onChange={() => setReason(text)} /> {text}
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
  return { busy, dialog, approve: (photos) => decide("APPROVE", photos), askReturn: (photo) => { setReason(REASONS[0]); setReturning(photo); } };
}

/** Student photos waiting for this school. Many on one screen. */
export default function StudentPhotoReview() {
  const { answer, error, again } = useAnswer("/api/student-photos");
  const data = answer?.data;
  const { busy, dialog, approve, askReturn } = usePhotoDecision(again);

  const items = data?.items || [];
  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <div className="card p-6" role="status" aria-label="Loading"><div className="skeleton h-5 w-2/3" /></div>}
      {data && items.length === 0 && (
        <p className="card flex items-center justify-center gap-2 p-8 text-sm text-muted"><CheckCircle2 aria-hidden className="text-success" /> No photos are waiting.</p>
      )}

      {items.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{data.total > items.length ? `${items.length} of ${data.total} waiting` : `${data.total} waiting`}</p>
            {items.length > 1 && (
              <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => approve(items)}>Approve all {items.length}</button>
            )}
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((photo) => (
              <li key={photo.studentId} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Photo sent by ${photo.name}`} className="aspect-square w-full bg-surface-2 object-contain" />
                <div className="space-y-2 p-3">
                  <div>
                    <p className="truncate text-sm font-semibold text-ink">{photo.name}</p>
                    <p className="text-xs text-muted">{photo.grade}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className="btn btn-soft btn-sm" disabled={busy} aria-label={`Approve ${photo.name}`} onClick={() => approve([photo])}><Check aria-hidden size={16} /></button>
                    <button type="button" className="btn btn-soft-danger btn-sm" disabled={busy} aria-label={`Return ${photo.name}`} onClick={() => askReturn(photo)}><Undo2 aria-hidden size={16} /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {dialog}
    </div>
  );
}
