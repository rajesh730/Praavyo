"use client";

import { readJson } from "@/lib/client/readJson";
import { useState } from "react";
import Link from "next/link";
import { CircleCheck, UserLock as FaUserLock } from "lucide-react";
import Modal from "@/components/shared/Modal";

/**
 * Message ONE specific guardian.
 *
 * Distinct from the bulk composer on purpose. Selecting a student there reaches
 * every guardian of that child — right for "sports day is Friday", wrong for a
 * private word with one parent. In a separated-family arrangement sending to
 * both can be actively harmful, so this path targets a single
 * ParentStudentLink.
 */
export default function MessageGuardianDialog({
  linkId,
  guardianName,
  studentName,
  canReply = true,
  onClose,
}) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/school/guardians/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ linkId, message }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not send");
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <Modal title={`Message ${guardianName}`} size="sm" onClose={onClose} footer={<button type="button" onClick={onClose} className="btn btn-primary">Done</button>}>
        <div className="py-2 text-center">
          <CircleCheck aria-hidden className="mx-auto text-success" size={32} />
          <p className="mt-2 font-semibold text-ink">Sent to {guardianName}</p>
          <p className="mt-1 text-sm text-muted">
            Their reply comes to your <Link href="/school/messages" className="font-semibold text-brand hover:underline">Inbox</Link>.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={`Message ${guardianName}`}
      size="sm"
      keepOpen={Boolean(message.trim())}
      onClose={onClose}
      footer={(
        <button type="button" onClick={send} disabled={sending || !message.trim()} className="btn btn-primary">
          {sending ? "Sending…" : "Send"}
        </button>
      )}
    >
      <p className="text-sm text-muted">Only {guardianName} will see this. Other guardians of {studentName} will not.</p>
      {!canReply && (
        <p className="mt-3 flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
          <FaUserLock aria-hidden size={16} className="mt-0.5 shrink-0" />
          <span>They cannot reply. Turn on &quot;Message the school&quot; under Change access if you want an answer.</span>
        </p>
      )}
      <textarea
        rows={5}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        aria-label={`Message to ${guardianName}`}
        placeholder={`Write to ${guardianName} about ${studentName}...`}
        className="input mt-3 w-full"
      />
      {error && <p role="alert" className="mt-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
    </Modal>
  );
}
