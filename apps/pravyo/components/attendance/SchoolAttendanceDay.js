"use client";

import { useState } from "react";
import { CalendarCheck, Check } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { nepalDay } from "@/lib/shared/nepalTime";
import { showMessage } from "@pravyo/ui/dialogs";

const COUNTS = [["present", "Present", "text-success"], ["absent", "Absent", "text-danger"], ["leave", "Leave", "text-warning"]];

function ClassRow({ row, saturday, busy, onRemind }) {
  const teacher = row.teachers.join(", ") || "No class teacher yet";
  return (
    <li className="flex items-center gap-3 px-3 py-3 sm:px-4">
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <p className="font-semibold text-ink">{row.grade}</p>
        <p className="text-sm text-muted">{teacher}</p>
      </div>
      {row.saved ? (
        <p className="flex shrink-0 gap-3 text-center sm:gap-6">
          {COUNTS.map(([key, label, look]) => (
            <span key={key}><strong className={`block text-lg leading-tight ${row[key] ? look : "text-subtle"}`}>{row[key]}</strong><span className="block text-xs text-muted">{label}</span></span>
          ))}
        </p>
      ) : (
        <div className="flex shrink-0 flex-col items-end gap-1">
          {!saturday && <span className="badge badge-warning">Not saved</span>}
          {row.reminded ? <span className="flex items-center gap-1 text-sm text-success"><Check aria-hidden size={16} /> Reminded</span>
            : row.canRemind && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={onRemind} aria-label={`Remind the class teacher of ${row.grade}`}>Remind</button>}
        </div>
      )}
    </li>
  );
}

/** Every class on one day, from the registers the class teachers save. */
export default function SchoolAttendanceDay() {
  const { calendar } = useCalendarPreference();
  const [day, setDay] = useState(() => nepalDay());
  const [busy, setBusy] = useState("");
  const { answer, error, loading, again } = useAnswer(`/api/school/attendance?day=${day}`);
  const data = answer?.data;
  const saved = data?.classes.filter((row) => row.saved) || [];
  const total = (key) => saved.reduce((sum, row) => sum + row[key], 0);

  const remind = async (grade) => {
    setBusy(grade);
    try {
      await sendJson("POST", "/api/school/attendance", { grade, day });
    } catch (reason) {
      await showMessage({ title: reason.message });
    }
    setBusy("");
    again();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Attendance" />
      <div className="sm:max-w-xs"><label className="label" htmlFor="school-attendance-day">Day</label>
        <DatePickerField id="school-attendance-day" value={day} calendar={calendar} max={nepalDay()} clearable={false} onChange={setDay} />
      </div>
      {error && <AlertBanner type="error" title={error} />}
      {loading && !error && <LoadingState />}
      {!loading && data && !data.classes.length && <div className="card"><EmptyState icon={CalendarCheck} title="No students yet" /></div>}
      {!loading && data?.classes.length > 0 && (data.saturday && !saved.length ? (
        <div className="card"><EmptyState icon={CalendarCheck} title="Saturday: no school" /></div>
      ) : (
        <>
          {saved.length > 0 && (
            <div className="card grid grid-cols-3 p-4 text-center">
              {COUNTS.map(([key, label, look]) => <p key={key}><strong className={`block text-2xl ${look}`}>{total(key)}</strong><span className="text-sm text-muted">{label}</span></p>)}
            </div>
          )}
          <section aria-labelledby="attendance-classes">
            <h2 id="attendance-classes" className="mb-2">Classes</h2>
            <ul className="list m-0 list-none divide-y divide-line p-0">
              {data.classes.map((row) => <ClassRow key={row.grade} row={row} saturday={data.saturday} busy={busy === row.grade} onRemind={() => remind(row.grade)} />)}
            </ul>
          </section>
          {data.absent.length > 0 && (
            <section aria-labelledby="attendance-absent">
              <h2 id="attendance-absent" className="mb-2">Absent</h2>
              <ul className="list m-0 list-none divide-y divide-line p-0">
                {data.absent.map((row) => (
                  <li key={`${row.grade}-${row.student}`} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <p className="font-semibold text-ink">{row.name}</p>
                      <p className="text-sm text-muted">{[row.grade, row.rollNumber && `Roll ${row.rollNumber}`].filter(Boolean).join("\u00a0· ")}</p>
                    </div>
                    {row.days > 1 && <span className={`badge ${row.days > 2 ? "badge-danger" : "badge-warning"}`}>{row.days} days in a row</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ))}
    </div>
  );
}
