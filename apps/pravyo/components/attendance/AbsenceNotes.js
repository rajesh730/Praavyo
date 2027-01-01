"use client";

import { useState } from "react";
import { CalendarX2 } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import { NoteDays } from "@/components/student/StudentAttendance";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import { REASON_NAMES } from "@/lib/attendance/absenceWords";
import useAnswer from "@/lib/client/useAnswer";
import { showMessage } from "@pravyo/ui/dialogs";

const from = (note) => (note.sentBy === "PARENT" ? "Sent by the parent" : note.noParent ? "No parent on Praavyo. Call home first." : "The parent said yes");

function Answered({ notes }) {
  return (
    <section aria-labelledby="answered-notes">
      <h2 id="answered-notes" className="mb-2">Answered</h2>
      <ul className="card m-0 list-none divide-y divide-line p-0">
        {notes.map((note) => (
          <li key={note.id} className="flex items-start gap-3 p-4">
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p className="font-semibold text-ink">{note.name}</p>
              <p className="text-sm text-ink">{note.grade}, <NoteDays note={note} /></p>
              <p className="text-sm text-muted">By {note.answeredBy === "SCHOOL" ? "the school" : note.teacher || "the class teacher"}{note.answer && `: ${note.answer}`}</p>
            </div>
            <span className={`badge ${note.status === "ACCEPTED" ? "badge-success" : "badge-danger"}`}>{note.status === "ACCEPTED" ? "Accepted" : "Not accepted"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Absence notes that wait for an answer. The class teacher has them above the
 * register, and nothing when there are none. The school (`school`) has its own
 * screen with every class and the last answers.
 */
export default function AbsenceNotes({ onAnswered, school = false }) {
  const address = school ? "/api/school/absence-notes" : "/api/teacher/absence-notes";
  const { answer, error, again } = useAnswer(address);
  const [refusing, setRefusing] = useState(null);
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState("");
  const notes = answer?.data.notes || [];

  const decide = async (note, yes) => {
    setBusy(note.id);
    try {
      await sendJson("POST", address, { id: note.id, yes, answer: why });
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
  if (school && !answer) return <LoadingState title="Opening absence notes" message="One moment." />;
  const answered = answer?.data.answered || [];
  if (!notes.length && !answered.length) {
    return school ? <div className="card"><EmptyState icon={CalendarX2} title="No absence notes yet" description="Students and parents send them from Attendance." /></div> : null;
  }
  const waiting = notes.length > 0 && (
    <section aria-labelledby="waiting-notes">
      <h2 id="waiting-notes" className="mb-2">{school ? "Waiting for an answer" : "Absence notes"}</h2>
      <ul className="card m-0 list-none divide-y divide-line p-0">
        {notes.map((note) => (
          <li key={note.id} className="p-4 [overflow-wrap:anywhere]">
            <p className="font-semibold text-ink">{note.name}</p>
            <p className="text-ink">{school && `${note.grade}, `}<NoteDays note={note} /></p>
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
  if (!school) return waiting;
  return <div className="max-w-3xl space-y-5">{waiting}{answered.length > 0 && <Answered notes={answered} />}</div>;
}
