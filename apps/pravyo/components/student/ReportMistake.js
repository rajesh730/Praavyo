"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import Modal from "@/components/shared/Modal";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

const MISTAKES_PATH = `${PROFILE_PATH}/mistakes`;

/** A student never changes an official record: they tell who issued it. `kind`: CERTIFICATE or RESULT. */
export default function ReportMistake({ kind, id, title, className = "btn btn-ghost btn-sm", onClose }) {
  // `onClose`: opened from a menu, so it has no button of its own.
  const [open, setOpen] = useState(Boolean(onClose));
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setSent((await sendJson("POST", "/api/student/mistakes", { kind, id, message })).message);
    } catch (reason) {
      setError(reason.message);
    }
    setBusy(false);
  };

  return (
    <>
      {!onClose && <button type="button" className={className} onClick={() => setOpen(true)}>Report a mistake</button>}
      {open && (
        <Modal title="Report a mistake" about={title} size="sm" onClose={() => { onClose?.(); setOpen(false); setSent(""); setError(""); setMessage(""); }}>
          {sent ? (
            <div className="text-center">
              <CircleCheck aria-hidden size={40} className="mx-auto text-success" />
              <p role="status" className="mt-2 font-semibold text-ink">{sent}</p>
              <p className="mt-1 text-sm text-muted">You get an alert when they answer.</p>
              <Link href={MISTAKES_PATH} className="btn btn-secondary mt-4">See what I reported</Link>
            </div>
          ) : (
            <form onSubmit={send} className="space-y-3">
              <div>
                <label className="label" htmlFor="mistake">What is wrong, and what is right?</label>
                <textarea id="mistake" className="input w-full" rows={4} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="My family name is Sharma, not Sarma." />
              </div>
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <button type="submit" className="btn btn-primary w-full" disabled={busy || message.trim().length < 5}>{busy ? "Sending…" : "Send"}</button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}

/** Everything the student reported: sent, checked, answered. */
export function ReportedMistakes() {
  const { answer, error } = useAnswer("/api/student/mistakes");
  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading" />;
  const { mistakes } = answer.data;
  if (!mistakes.length) return <div className="card"><EmptyState icon={TriangleAlert} title="You have not reported anything" description="On a certificate or a result, press Report a mistake." /></div>;
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {mistakes.map((row) => (
        <li key={row.id} className="card p-4 [overflow-wrap:anywhere] sm:p-5">
          <h2 className="text-base">{row.title}</h2>
          <p className="text-sm text-muted">To {row.to}, <AppDate value={row.sentAt} /></p>
          <ol className="steps mt-3">
            <li className="is-done">Sent</li>
            <li className={row.answer ? "is-done" : "is-now"}>{row.answer ? "Checked" : "They check it"}</li>
            <li className={row.answer ? "is-done" : undefined}>Answer</li>
          </ol>
          <p className="mt-3 text-sm text-muted">You wrote</p>
          <p className="whitespace-pre-line text-ink">{row.message}</p>
          {row.answer && <><p className="mt-3 text-sm text-muted">Answer, <AppDate value={row.answeredAt} /></p><p className="whitespace-pre-line text-ink">{row.answer}</p></>}
        </li>
      ))}
    </ul>
  );
}
