"use client";

import { useState } from "react";
import { MessageSquareQuote, Plus } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { askConfirm } from "@pravyo/ui/dialogs";

const URL = "/api/student/recommendations";
const STATES = {
  ASKED: ["Waiting for the teacher", "badge-warning"],
  DECLINED: ["Cannot write one now", "badge-neutral"],
  WRITTEN: ["New", "badge-brand"],
  SHOWN: ["On my profile", "badge-success"],
  HIDDEN: ["Only I see it", "badge-neutral"],
};

function AskForm({ teachers, onDone, onCancel }) {
  const [choice, setChoice] = useState("");
  const [about, setAbout] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const severalSchools = new Set(teachers.map((row) => row.schoolId)).size > 1;

  const send = async (event) => {
    event.preventDefault();
    const [teacherId, schoolId] = choice.split(":");
    setBusy(true);
    setError("");
    try {
      await sendJson("POST", URL, { teacherId, schoolId, about });
      onDone();
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="card space-y-4 p-4 sm:p-5">
      <div>
        <label htmlFor="recommend-teacher" className="label">Which teacher?</label>
        <select id="recommend-teacher" className="input w-full" required value={choice} disabled={busy} onChange={(event) => setChoice(event.target.value)}>
          <option value="">Choose a teacher</option>
          {teachers.map((row) => <option key={`${row.teacherId}:${row.schoolId}`} value={`${row.teacherId}:${row.schoolId}`}>{[row.name, row.designation, severalSchools && row.schoolName].filter(Boolean).join(", ")}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="recommend-about" className="label">What should they write about? (optional)</label>
        <textarea id="recommend-about" className="input w-full" rows={3} maxLength={300} value={about} disabled={busy} placeholder="e.g. My stories, and how I work with others" onChange={(event) => setAbout(event.target.value)} />
      </div>
      {error && <AlertBanner type="error" message={error} />}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !choice} className="btn btn-primary max-sm:flex-1">{busy ? "Sending..." : "Ask"}</button>
        <button type="button" disabled={busy} onClick={onCancel} className="btn btn-secondary max-sm:flex-1">Cancel</button>
      </div>
    </form>
  );
}

/** Ask a teacher for a few lines, then choose if they go on the profile. */
export default function StudentRecommendations() {
  const { answer, error, again } = useAnswer(URL);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading your recommendations" />;

  const { recommendations, teachers } = answer.data;
  const live = new Set(recommendations.filter((row) => row.status !== "DECLINED").map((row) => row.teacherId));
  const canAsk = teachers.filter((row) => !live.has(row.teacherId));

  const decide = async (row, choice) => {
    if (choice === "REMOVE" && row.text && !(await askConfirm({ title: "Take it away?", message: `What ${row.name} wrote will be gone. You can ask again later.`, confirmLabel: "Take it away" }))) return;
    setBusy(row.id);
    setProblem("");
    try {
      await sendJson("PATCH", `${URL}/${row.id}`, { choice });
    } catch (reason) {
      setProblem(reason.message);
    }
    again();
    setBusy("");
  };

  return (
    <div className="space-y-4">
      {problem && <AlertBanner type="error" message={problem} />}
      {asking
        ? <AskForm teachers={canAsk} onCancel={() => setAsking(false)} onDone={() => { again(); setAsking(false); }} />
        : canAsk.length > 0 && <button type="button" onClick={() => setAsking(true)} className="btn btn-primary inline-flex items-center gap-1.5 max-sm:w-full"><Plus aria-hidden size={18} /> Ask a teacher</button>}
      {!recommendations.length && !asking && (
        <div className="card"><EmptyState icon={MessageSquareQuote} title="No recommendations yet" description={canAsk.length ? "A teacher of your school can write a few lines about you." : "You can ask when your school's teachers are on Praavyo."} /></div>
      )}
      {recommendations.map((row) => {
        const [label, tone] = STATES[row.status];
        return (
          <article key={row.id} className="card p-4 [overflow-wrap:anywhere] sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="text-base">{row.name}</h2>{row.about && <p className="text-sm text-muted">{row.about}</p>}</div>
              <span className={`badge ${tone} text-xs`}>{label}</span>
            </div>
            {row.text ? <p className="mt-3 whitespace-pre-line text-lg text-ink">{row.text}</p> : row.asked && <p className="mt-2 text-sm text-body">You asked: {row.asked}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {["WRITTEN", "HIDDEN"].includes(row.status) && <button type="button" disabled={busy === row.id} onClick={() => decide(row, "SHOW")} className="btn btn-primary btn-sm">Show on my profile</button>}
              {row.status === "WRITTEN" && <button type="button" disabled={busy === row.id} onClick={() => decide(row, "HIDE")} className="btn btn-secondary btn-sm">Not now</button>}
              {row.status === "SHOWN" && <button type="button" disabled={busy === row.id} onClick={() => decide(row, "HIDE")} className="btn btn-secondary btn-sm">Take off my profile</button>}
              {row.status !== "WRITTEN" && row.status !== "SHOWN" && <button type="button" disabled={busy === row.id} onClick={() => decide(row, "REMOVE")} className="btn btn-ghost btn-sm">{row.status === "ASKED" ? "Cancel" : "Remove"}</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
