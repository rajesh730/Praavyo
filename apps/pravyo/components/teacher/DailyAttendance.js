"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Check } from "lucide-react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import EmptyState from "@/components/shared/EmptyState";
import AbsenceNotes from "@/components/attendance/AbsenceNotes";
import { gradeSummaries, useTeacherWorkspace } from "@/components/teacher/workspace/shared";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { FILL_BACK } from "@/lib/attendance/absenceWords";
import { sendJson } from "@/lib/client/sendJson";
import { nepalDay } from "@/lib/shared/nepalTime";

const STATUSES = [["PRESENT", "Present"], ["ABSENT", "Absent"], ["LEAVE", "Leave"]];
const LOOKS = { PRESENT: "bg-success text-white", ABSENT: "bg-danger text-white", LEAVE: "bg-marigold text-ink" };

/** The class teacher's register of one day: names on the left, the choice on the right. Everyone is present until marked, and a saved day can be changed. */
export default function DailyAttendance() {
  const { calendar } = useCalendarPreference();
  const { workspace, error: workspaceError } = useTeacherWorkspace();
  const [grade, setGrade] = useRememberedState("teacher-attendance:grade", "");
  const [day, setDay] = useState(() => nepalDay());
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);

  const grades = workspace ? gradeSummaries(workspace).filter((entry) => entry.classTeacher).map((entry) => entry.grade) : [];
  const selected = grades.includes(grade) ? grade : grades[0] || "";

  useEffect(() => {
    if (!selected || !day) return undefined;
    let live = true;
    sendJson("GET", `/api/teacher/attendance?${new URLSearchParams({ grade: selected, day })}`)
      .then((reply) => { if (live) setRecord(reply.data); })
      .catch((reason) => { if (live) setError(reason.message); });
    return () => { live = false; };
  }, [selected, day, round]);

  const open = (change) => { setRecord(null); setError(""); change(); };
  const mark = (student, status) => {
    setError("");
    setRecord((current) => ({ ...current, changed: true, entries: current.entries.map((row) => (row.student === student ? { ...row, status } : row)) }));
  };

  async function save() {
    setBusy(true);
    setError("");
    try {
      const entries = record.entries.map(({ student, status }) => ({ student, status }));
      const reply = await sendJson("POST", "/api/teacher/attendance", { grade: selected, day, revision: record.revision, entries });
      setRecord((current) => ({ ...current, changed: false, revision: reply.data.revision }));
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }

  const countOf = (status) => record.entries.filter((row) => row.status === status).length;
  const saved = record && record.revision !== null && !record.changed;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Attendance" />
      {/* An accepted note changes the register, unless marks here are not saved yet. */}
      {grades.length > 0 && <AbsenceNotes onAnswered={() => !record?.changed && setRound((now) => now + 1)} />}
      {workspaceError && <AlertBanner type="error" title={workspaceError} />}
      {!workspace && !workspaceError && <LoadingState />}
      {workspace && !grades.length && (
        <div className="card"><EmptyState icon={CalendarCheck} title="No class yet" description="Only the class teacher marks attendance. Your school chooses the class teacher." /></div>
      )}
      {selected && (
        <div className="grid gap-3 sm:grid-cols-2">
          {grades.length > 1 && (
            <label className="block"><span className="label">Class</span>
              <select className="input" disabled={busy} value={selected} onChange={(event) => { const { value } = event.target; open(() => setGrade(value)); }}>
                {grades.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          )}
          <div><label className="label" htmlFor="attendance-day">Day</label>
            <DatePickerField id="attendance-day" value={day} calendar={calendar} max={nepalDay()} clearable={false} disabled={busy} onChange={(value) => open(() => setDay(value))} />
          </div>
        </div>
      )}
      {error && <AlertBanner type="error" title={error} />}
      {selected && !record && !error && <LoadingState />}
      {record && !record.entries.length && (
        <div className="card"><EmptyState icon={CalendarCheck} title={day === nepalDay() ? "No students in this class yet" : "No attendance was saved on this day"}
          description={day === nepalDay() ? undefined : `You can fill in the last ${FILL_BACK} days.`} /></div>
      )}
      {record?.entries.length > 0 && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2>{selected}</h2>
            <span className="text-sm text-muted">{STATUSES.map(([status, label]) => `${countOf(status)} ${label.toLowerCase()}`).join(", ")}</span>
          </div>
          {record.revision === null && day !== nepalDay() && <p className="text-sm font-semibold text-warning">This day is not saved yet. Mark who did not come, then save.</p>}
          <div className="list">
            <div aria-hidden className="flex items-center justify-between bg-surface-2 px-3 py-2 text-xs font-semibold text-muted sm:px-4"><span>Student</span><span>Status</span></div>
            <ul className="m-0 list-none divide-y divide-line border-t border-line p-0">
              {record.entries.map((row) => (
                <li key={row.student} className="flex items-center gap-2 px-3 py-2 sm:px-4">
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block font-semibold leading-snug text-ink">{row.name}</span>
                    <span className="block text-xs text-muted">{[row.rollNumber && `Roll ${row.rollNumber}`, row.section && `Section ${row.section}`].filter(Boolean).join("\u00a0· ")}</span>
                  </span>
                  <span className="flex shrink-0 divide-x divide-line overflow-hidden rounded-control border border-line" role="group" aria-label={row.name}>
                    {STATUSES.map(([status, label]) => (
                      <button key={status} type="button" disabled={busy} aria-pressed={row.status === status} onClick={() => mark(row.student, status)}
                        className={`h-10 px-2 text-xs font-semibold -outline-offset-2 sm:px-4 ${row.status === status ? LOOKS[status] : "bg-surface text-muted hover:bg-surface-2"}`}>{label}</button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {day === nepalDay() && !saved && countOf("ABSENT") > 0 && <p className="text-sm text-muted">Parents of absent students get an alert when you save.</p>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={busy || saved} onClick={save}>{busy ? "Saving…" : record.revision === null ? "Save attendance" : "Save changes"}</button>
            {saved && <p role="status" className="flex items-center gap-1.5 text-sm text-success"><Check aria-hidden size={18} className="shrink-0" /> Attendance is saved. You can change it later.</p>}
          </div>
        </>
      )}
    </div>
  );
}
