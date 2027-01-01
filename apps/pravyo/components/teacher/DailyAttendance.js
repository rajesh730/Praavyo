"use client";

import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import EmptyState from "@/components/shared/EmptyState";
import AbsenceNotes from "@/components/attendance/AbsenceNotes";
import { gradeSummaries, useTeacherWorkspace } from "@/components/teacher/workspace/shared";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { sendJson } from "@/lib/client/sendJson";
import { nepalDay } from "@/lib/shared/nepalTime";
import { plural } from "@/lib/shared/plural";

const STATUSES = [["PRESENT", "Present"], ["ABSENT", "Absent"], ["LEAVE", "Leave"]];
const LOOKS = { PRESENT: "btn-primary", ABSENT: "btn-danger", LEAVE: "border-marigold bg-marigold text-ink" };

/** The class teacher's register of one day. Everyone is present until marked. */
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

  const absent = record?.entries.filter((row) => row.status === "ABSENT").length || 0;
  const leave = record?.entries.filter((row) => row.status === "LEAVE").length || 0;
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
        <div className="card"><EmptyState icon={CalendarCheck} title={day === nepalDay() ? "No students in this class yet" : "No attendance was saved on this day"} /></div>
      )}
      {record?.entries.length > 0 && (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <h2>{selected}</h2>
            <span className="text-sm text-muted">{plural(record.entries.length, "student")}{absent > 0 && `, ${absent} absent`}{leave > 0 && `, ${leave} on leave`}</span>
          </div>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {record.entries.map((row) => (
              <li key={row.student} className="list-row flex-wrap">
                <span className="min-w-36 flex-1">
                  <span className="block font-semibold text-ink">{row.name}</span>
                  <span className="block text-xs text-muted">{[row.rollNumber && `Roll ${row.rollNumber}`, row.section && `Section ${row.section}`].filter(Boolean).join("\u00a0· ")}</span>
                </span>
                <span className="flex shrink-0 gap-1.5" role="group" aria-label={row.name}>
                  {STATUSES.map(([status, label]) => (
                    <button key={status} type="button" disabled={busy} aria-pressed={row.status === status} onClick={() => mark(row.student, status)}
                      className={`btn btn-sm ${row.status === status ? LOOKS[status] : "btn-secondary"}`}>{label}</button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary mt-3 w-full sm:w-auto" disabled={busy || saved} onClick={save}>{busy ? "Saving…" : saved ? "Saved" : "Save attendance"}</button>
        </>
      )}
    </div>
  );
}
