"use client";

import { useState } from "react";
import { CalendarX2 } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import AbsenceForm from "@/components/attendance/AbsenceForm";
import MonthView from "@/components/attendance/MonthView";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { sendJson } from "@/lib/client/sendJson";
import { noteSteps, REASON_NAMES, REASONS } from "@/lib/attendance/absenceWords";
import { dateOf, monthOf } from "@/lib/attendance/months";
import { nepalDay } from "@/lib/shared/nepalTime";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";

const MONTH_WORDS = {
  PRESENT: "Present", LEAVE: "Leave", ABSENT: "Absent",
  none: "Your class teacher has not marked this month.", earlier: "Earlier month", later: "Later month",
  week: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};
const FORM_WORDS = {
  title: "I will be absent", when: "When?", TODAY: "Today", TOMORROW: "Tomorrow", DAYS: "Choose days", from: "First day", to: "Last day",
  why: "Why?", ...REASONS, more: "Anything to add? (optional)", writeWhy: "Write why", send: "Send", sending: "Sending…",
};
const BADGE = { ACCEPTED: ["badge-success", "Accepted"], PARENT_NO: ["badge-neutral", "Parent said no"], TEACHER_NO: ["badge-danger", "Not accepted"] };
const LINE = { done: "is-done", now: "is-now", no: "is-now" };

export const NoteDays = ({ note }) => <><AppDate value={dateOf(note.from)} />{note.to !== note.from && <> to <AppDate value={dateOf(note.to)} /></>}</>;

function Note({ note, onTakeBack }) {
  const waiting = ["PARENT", "TEACHER"].includes(note.status);
  const [look, label] = BADGE[note.status] || [];
  return (
    <li className="p-4">
      <div className="flex items-start gap-3">
        <CalendarX2 aria-hidden size={20} className="mt-0.5 shrink-0 text-body" />
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <p className="font-semibold text-ink"><NoteDays note={note} /></p>
          <p className="text-sm text-muted">{[REASON_NAMES[note.reason], note.note].filter(Boolean).join(": ")}</p>
          {note.answer && <p className="mt-1 text-sm text-ink">Your class teacher wrote: {note.answer}</p>}
        </div>
        {label && <span className={`badge ${look}`}>{label}</span>}
      </div>
      {waiting && (
        <>
          <ol className="steps mt-3">{noteSteps(note).map((step) => <li key={step.label} className={LINE[step.state]}>{step.label}</li>)}</ol>
          {note.sentBy === "STUDENT" && <button type="button" onClick={() => onTakeBack(note)} className="btn btn-ghost btn-sm mt-2 text-danger">Take it back</button>}
        </>
      )}
    </li>
  );
}

/** My School, Attendance: the month, and "I will be absent". */
export default function StudentAttendance() {
  const { calendar } = useCalendarPreference();
  const [back, setBack] = useState(0);
  const [writing, setWriting] = useState(false);
  const today = nepalDay();
  const month = monthOf(today, calendar, back);
  const { answer, error, again } = useAnswer(`/api/student/attendance?${new URLSearchParams({ from: month.from, to: month.to })}`);
  const data = answer?.data;

  if (error && !data) return <AlertBanner type="error" title="Attendance did not open" message={error} />;
  if (!data) return <LoadingState title="Opening attendance" message="One moment." />;

  const takeBack = async (note) => {
    if (!(await askConfirm({ title: "Take this note back?", confirmLabel: "Take it back" }))) return;
    try {
      await sendJson("DELETE", `/api/student/attendance?id=${note.id}`);
    } catch (reason) {
      await showMessage({ title: reason.message });
    }
    again();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="sr-only">Attendance</h1>
      {data.canSend
        ? <button type="button" className="btn btn-primary inline-flex w-full items-center justify-center gap-2 sm:w-auto" onClick={() => setWriting(true)}><CalendarX2 aria-hidden size={18} /> I will be absent</button>
        : <p className="text-sm text-muted">You can send an absence note here once your school chooses a class teacher for your grade.</p>}
      <MonthView month={month} days={data.days} words={MONTH_WORDS} back={back} onBack={setBack} today={today} />
      {data.notes.length > 0 && (
        <section aria-labelledby="absence-notes">
          <h2 id="absence-notes" className="mb-2">My absence notes</h2>
          <ul className="card m-0 list-none divide-y divide-line p-0">{data.notes.map((note) => <Note key={note.id} note={note} onTakeBack={takeBack} />)}</ul>
        </section>
      )}
      {writing && (
        <AbsenceForm
          today={today}
          calendar={calendar}
          words={FORM_WORDS}
          next={`Your parent says yes first. Then it goes to ${data.teacher || "your class teacher"}.`}
          onClose={() => setWriting(false)}
          send={async (body) => { await sendJson("POST", "/api/student/attendance", body); setWriting(false); again(); }}
        />
      )}
    </div>
  );
}
