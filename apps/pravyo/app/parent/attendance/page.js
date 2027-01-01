"use client";

import { useState } from "react";
import { CalendarX2 } from "lucide-react";
import AbsenceForm from "@/components/attendance/AbsenceForm";
import MonthView from "@/components/attendance/MonthView";
import { useParentApp, useParentFetch, useParentResource } from "@/components/parent/ParentAppContext";
import ParentEmptyState from "@/components/parent/ParentEmptyState";
import ParentPermissions, { noteDays } from "@/components/parent/ParentPermissions";
import { monthOf } from "@/lib/attendance/months";
import { nepalDay } from "@/lib/shared/nepalTime";

const BADGE = { ACCEPTED: "badge-success", TEACHER_NO: "badge-danger", PARENT: "badge-warning", TEACHER: "badge-warning" };
const FORM_KEYS = ["when", "TODAY", "TOMORROW", "DAYS", "from", "to", "why", "SICK", "FAMILY", "FESTIVAL", "OTHER", "more", "writeWhy", "send", "sending"];

/** The child's days at school, and a note when they cannot come. */
export default function ParentAttendancePage() {
  const { t, selectedChildId, childList, preferences } = useParentApp();
  const ask = useParentFetch();
  const [back, setBack] = useState(0);
  const [writing, setWriting] = useState(false);
  const calendar = preferences.calendarPreference;
  const today = nepalDay();
  const month = monthOf(today, calendar, back, t.locale);
  const { data, error, reload } = useParentResource(`/api/parent/attendance?${new URLSearchParams({ from: month.from, to: month.to })}`);
  if (!selectedChildId) return null;
  if (error) return <ParentEmptyState emoji="!" tone="neutral" title={error} action={<button type="button" className="btn btn-primary" onClick={reload}>{t("common.retry")}</button>} />;
  if (!data) return <div className="h-72 animate-pulse rounded-card bg-surface-2" aria-label={t("common.loading")} />;

  const words = {
    ...Object.fromEntries(["PRESENT", "LEAVE", "ABSENT"].map((status) => [status, t(`absence.${status}day`)])),
    none: t("absence.none"), earlier: t("absence.earlier"), later: t("absence.later"), week: t("absence.week").split(","),
  };
  const child = childList.find((row) => row.studentId === selectedChildId);
  return (
    <div className="space-y-4">
      <h1>{t("nav.attendance")}</h1>
      <ParentPermissions childName={child?.name} />
      {data.maySend && (data.canSend
        ? <button type="button" className="btn btn-primary inline-flex w-full items-center justify-center gap-2 sm:w-auto" onClick={() => setWriting(true)}><CalendarX2 aria-hidden size={18} /> {t("absence.button")}</button>
        : <p className="text-sm text-muted">{t("absence.noTeacher")}</p>)}
      <MonthView month={month} days={data.days} words={words} back={back} onBack={setBack} today={today} nepali={t.locale === "ne"} />
      {data.notes.length > 0 && (
        <section aria-labelledby="absence-notes">
          <h2 id="absence-notes" className="mb-2">{t("absence.notes")}</h2>
          <ul className="card m-0 list-none divide-y divide-line p-0">
            {data.notes.map((note) => (
              <li key={note.id} className="flex items-start gap-3 p-4">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  <span className="block font-semibold text-ink">{noteDays(note, { t, calendar })}</span>
                  <span className="block text-sm text-muted">{[t(`absence.${note.reason}`), note.note].filter(Boolean).join(": ")}</span>
                  {note.answer && <span className="block text-sm text-ink">{t("absence.refusedBody", { reason: note.answer })}</span>}
                </span>
                <span className={`badge ${BADGE[note.status] || "badge-neutral"}`}>{t(`absence.status.${note.status}`)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {writing && (
        <AbsenceForm
          today={today}
          calendar={calendar}
          words={{ title: t("absence.button"), ...Object.fromEntries(FORM_KEYS.map((key) => [key, t(`absence.${key}`)])) }}
          next={t("absence.next")}
          onClose={() => setWriting(false)}
          send={async (body) => {
            await ask("/api/parent/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
            setWriting(false);
            reload();
          }}
        />
      )}
    </div>
  );
}
