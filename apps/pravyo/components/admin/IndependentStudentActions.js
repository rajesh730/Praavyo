"use client";

import { useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

const DIALOG = {
  BLOCK: { title: "Block this student?", confirm: "Block", tone: "danger", message: (s) => `${s.name} will be signed out and cannot sign in. Nothing is deleted, and you can unblock them later.` },
  UNBLOCK: { title: "Unblock this student?", confirm: "Unblock", tone: "info", message: (s) => `${s.name} can sign in again.` },
  SEND_PASSWORD_LINK: {
    title: "Send a new password?",
    confirm: "Send password",
    tone: "warning",
    message: (s) => `${s.email} will get a new password. The old one works until they use it.${s.emailConfirmed ? "" : " The student never confirmed this email, so first check with them that it is right: whoever reads it can open the account."}`,
  },
};

/** Block, unblock, or email a new password. `onDone(message, failed)` after each. */
export default function IndependentStudentActions({ student, onDone }) {
  const [asking, setAsking] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = (action) => { setReason(""); setAsking(action); };

  const confirm = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/independent-students/${student.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: asking, reason }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not save the change.");
      await onDone(payload.message, false);
    } catch (failure) {
      await onDone(failure.message, true);
    } finally {
      setBusy(false);
      setAsking("");
    }
  };

  const dialog = DIALOG[asking];
  return (
    <>
      <div className="flex shrink-0 flex-wrap gap-2">
        {student.status === "BLOCKED" ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ask("UNBLOCK")}>Unblock</button>
        ) : (
          <>
            {student.email && <button type="button" className="btn btn-secondary btn-sm" onClick={() => ask("SEND_PASSWORD_LINK")}>Send new password</button>}
            <button type="button" className="btn btn-soft-danger btn-sm" onClick={() => ask("BLOCK")}>Block</button>
          </>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(dialog)}
        title={dialog?.title}
        message={dialog?.message(student)}
        confirmLabel={dialog?.confirm}
        tone={dialog?.tone}
        busy={busy}
        confirmDisabled={asking === "BLOCK" && reason.trim().length < 3}
        onConfirm={confirm}
        onClose={() => setAsking("")}
      >
        {asking === "BLOCK" && (
          <label className="mt-3 block">
            <span className="label">Why?</span>
            <input name="block-reason" className="input w-full" value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
