"use client";

import { useState } from "react";
import { NoteDays } from "@/components/student/StudentAttendance";
import { sendJson } from "@/lib/client/sendJson";
import { REASON_NAMES } from "@/lib/attendance/absenceWords";
import useAnswer from "@/lib/client/useAnswer";
import { showMessage } from "@pravyo/ui/dialogs";

const from = (note) => (note.sentBy === "PARENT" ? "Sent by the parent" : note.noParent ? "No parent on Praavyo. Call home first." : "The parent said yes");

/** Absence notes that wait for the class teacher, above the register. Nothing when there are none. */
export default function AbsenceNotes({ onAnswered }) {
  const { answer, error, again } = useAnswer("/api/teacher/absence-notes");
  const [refusing, setRefusing] = useState(null);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState("");
  const notes = answer?.data.notes || [];

  const decide = async (note, yes) => {
    setBusy(note.id);
    try {
      await sendJson("POST", "/api/teacher/absence-notes", { id: note.id, yes, answer: why });
      setRefusing(null);
      setWhy("");
      onAnswered?.();
    } catch (reason) {
      await showMessage({ title: reason.message });
    }
    setBusy("");
    again();
  };

  if (error) return <p role="alert" className="text-sm text-danger">Absence notes did not load. {error}</p>;
  if (!notes.length) return null;
  return (
    <section aria-labelledby="waiting-notes">
      <h2 id="waiting-notes" className="mb-2">Absence notes</h2>
      <ul className="card m-0 list-none divide-y divide-line p-0">
        {notes.map((note) => (
          <li key={note.id} className="p-4 [overflow-wrap:anywhere]">
            <p className="font-semibold text-ink">{note.name}</p>
            <p className="text-ink"><NoteDays note={note} /></p>
            <p className="text-sm text-muted">{[REASON_NAMES[note.reason], note.note].filter(Boolean).join(": ")}</p>
            <p className={`text-sm ${note.noParent ? "font-semibold text-warning" : "text-muted"}`}>{from(note)}</p>
            {refusing === note.id ? (
              <div className="mt-3 space-y-2">
                <label className="label" htmlFor={`why-${note.id}`}>Why not? The student reads this.</label>
                <input id={`why-${note.id}`} className="input w-full" maxLength={200} value={why} onChange={(event) => setWhy(event.target.value)} />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-danger btn-sm" disabled={busy === note.id || why.trim().length < 3} onClick={() => decide(note, false)}>Do not accept</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRefusing(null)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-2">
                <button type="button" className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={() => decide(note, true)}>Accept</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setWhy(""); setRefusing(note.id); }}>Do not accept</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
