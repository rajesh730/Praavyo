"use client";

import { useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import PrintButton from "@/components/school/PrintButton";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { monthOf } from "@/lib/attendance/months";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { nepalDay } from "@/lib/shared/nepalTime";

/** How often each student of one class came in one month. It can be printed. */
export default function SchoolAttendanceMonth() {
  const { calendar } = useCalendarPreference();
  const [grade, setGrade] = useRememberedState("school-attendance:grade", "");
  const [back, setBack] = useState(0);
  const month = monthOf(nepalDay(), calendar, back);
  const { answer, error, loading } = useAnswer(`/api/school/attendance?${new URLSearchParams({ grade, from: month.from, to: month.to })}`);
  const data = answer?.data;
  const students = data?.students || [];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="cas-print-hide"><PageHeader title="Attendance" action={!loading && students.length > 0 && <PrintButton />} /></div>
      {data?.grades.length > 0 && (
        <label className="cas-print-hide block sm:max-w-xs"><span className="label">Class</span>
          <select className="input" value={data.grades.includes(grade) ? grade : data.grade} onChange={(event) => setGrade(event.target.value)}>
            {data.grades.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      )}
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost btn-sm cas-print-hide" aria-label="Earlier month" disabled={back >= 11} onClick={() => setBack(back + 1)}><ChevronLeft aria-hidden size={20} /></button>
        <h2 aria-live="polite" className="text-center">{data?.grade && !loading ? `${data.grade}, ${month.title}` : month.title}</h2>
        <button type="button" className="btn btn-ghost btn-sm cas-print-hide" aria-label="Later month" disabled={back === 0} onClick={() => setBack(back - 1)}><ChevronRight aria-hidden size={20} /></button>
      </div>
      {error && <AlertBanner type="error" title={error} />}
      {loading && !error && <LoadingState />}
      {!loading && data && !students.length && <div className="card"><EmptyState icon={CalendarCheck} title="No attendance was saved in this month" /></div>}
      {!loading && students.length > 0 && (
        <>
          <div className="list">
            <table className="w-full table-fixed text-sm text-ink">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left">Student</th>
                  {["Present", "Leave", "Absent", "Came"].map((label) => <th key={label} scope="col" className="w-12 px-0 py-2 text-center sm:w-20">{label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {students.map((row) => (
                  <tr key={row.student}>
                    <td className="whitespace-normal py-2 pl-3 pr-1 font-semibold [overflow-wrap:anywhere]">{row.rollNumber && `${row.rollNumber}. `}{row.name}</td>
                    <td className="px-0 text-center">{row.present}</td>
                    <td className="px-0 text-center">{row.leave}</td>
                    <td className="px-0 text-center">{row.absent}</td>
                    <td className={`px-0 text-center font-semibold ${row.came < 75 ? "text-danger" : ""}`}>{row.came}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted">{data.schoolDays} {data.schoolDays === 1 ? "day" : "days"} saved. Leave is counted as not at school.</p>
        </>
      )}
    </div>
  );
}
