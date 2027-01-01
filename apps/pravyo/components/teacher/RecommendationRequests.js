"use client";

import { useState } from "react";
import AppDate from "@/components/common/AppDate";
import AlertBanner from "@/components/ui/AlertBanner";
import { sendJson } from "@/lib/client/sendJson";
import { askConfirm } from "@pravyo/ui/dialogs";

function Request({ row, onDone }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const answer = async (body, done) => {
    setBusy(true);
    setError("");
    try {
      await sendJson("POST", `/api/teacher/recommendations/${row.id}`, body);
      await onDone(done);
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };
  const decline = async () => {
    if (await askConfirm({ title: `Say no to ${row.studentName}?`, message: "They are told you cannot write one now.", confirmLabel: "Say no" })) {
      await answer({ decline: true }, `You said no to ${row.studentName}.`);
    }
  };

  return (
    <li className="card p-4 [overflow-wrap:anywhere]">
      <p className="font-semibold text-ink">{row.studentName} asks for a recommendation</p>
      <p className="text-sm text-muted">{[row.studentGrade, row.schoolName].filter(Boolean).join("\u00a0· ")}{"\u00a0· "}<AppDate value={row.askedAt} /></p>
      {row.about && <p className="mt-2 text-body">{row.about}</p>}
      <label htmlFor={`recommend-${row.id}`} className="label mt-3">A few lines about {row.studentName}</label>
      <textarea id={`recommend-${row.id}`} className="input w-full" rows={4} maxLength={1000} value={text} disabled={busy} onChange={(event) => setText(event.target.value)} />
      <p className="mt-1 text-sm text-muted">The student reads it first. If they show it, it is on their profile with your name.</p>
      {error && <div className="mt-2"><AlertBanner type="error" message={error} /></div>}
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={busy || text.trim().length < 20} onClick={() => answer({ text }, `Sent to ${row.studentName}.`)} className="btn btn-primary max-sm:flex-1">{busy ? "Sending..." : "Send"}</button>
        <button type="button" disabled={busy} onClick={decline} className="btn btn-secondary max-sm:flex-1">Say no</button>
      </div>
    </li>
  );
}

/** Students who asked this teacher to write a few lines about them. */
export default function RecommendationRequests({ requests, onDone }) {
  return <ul className="m-0 mb-4 list-none space-y-3 p-0">{requests.map((row) => <Request key={row.id} row={row} onDone={onDone} />)}</ul>;
}
