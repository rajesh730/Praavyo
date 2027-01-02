"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import AppDate from "@/components/common/AppDate";
import { dateOf } from "@/lib/attendance/months";
import { sendJson } from "@/lib/client/sendJson";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

/** Who came to the class, day by day. Nobody has come until Praavyo marks them. */
export default function TrainingAttendance({ list, onSaved }) {
  const { calendar } = useCalendarPreference();
  const { firstDay, today, attendance } = list;
  const [day, setDay] = useState(today);
  const [changed, setChanged] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (today < firstDay) return <section className="card p-4"><h2>Attendance</h2><p className="text-body">Opens on the first day of the class, <AppDate value={dateOf(firstDay)} />.</p></section>;

  const people = list.people.filter((person) => person.hasSeat);
  const days = Object.keys(attendance);
  const came = changed || attendance[day] || [];
  const isSaved = Boolean(attendance[day]) && !changed;
  const daysOf = (id) => days.filter((one) => attendance[one].includes(id)).length;
  const mark = (id) => setChanged(came.includes(id) ? came.filter((one) => one !== id) : [...came, id]);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const reply = await sendJson("PUT", "/api/admin/free-training", { day, came });
      onSaved(reply.data);
      setChanged(null);
    } catch (reason) {
      setError(reason.message);
    }
    setBusy(false);
  };

  return (
    <section className="card space-y-3 p-4" aria-labelledby="training-attendance">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="training-attendance">Attendance</h2>
        <span className="text-sm text-muted">{came.length} of {people.length} came</span>
      </div>
      <div className="sm:max-w-xs"><label className="label" htmlFor="training-day">Day of the class</label>
        <DatePickerField id="training-day" value={day} calendar={calendar} min={firstDay} max={today} clearable={false} disabled={busy} onChange={(value) => { setDay(value); setChanged(null); setError(""); }} />
      </div>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {people.map((person) => {
          const here = came.includes(person.id);
          return (
            <li key={person.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className="block font-semibold text-ink">{person.name}</span>
                {days.length > 0 && <span className="block text-sm text-muted">Came {daysOf(person.id)} of {days.length} {days.length === 1 ? "day" : "days"}</span>}
              </span>
              <button type="button" aria-pressed={here} aria-label={`${person.name} came`} disabled={busy} onClick={() => mark(person.id)} className={`btn btn-sm shrink-0 ${here ? "btn-primary" : "btn-secondary"}`}>{here && <Check aria-hidden size={16} />} Came</button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <div className="flex flex-col gap-2 pt-3 sm:flex-row sm:items-center">
        <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={busy || isSaved} onClick={save}>{busy ? "Saving…" : "Save attendance"}</button>
        {isSaved && <p role="status" className="text-sm text-success">Saved. You can change it later.</p>}
      </div>
    </section>
  );
}
