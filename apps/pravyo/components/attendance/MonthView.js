"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { toNepaliDigits } from "@pravyo/core/nepaliDate";
import { countDays } from "@/lib/attendance/months";

const LOOK = { PRESENT: "bg-success-soft text-success", LEAVE: "bg-warning-soft text-warning", ABSENT: "bg-danger-soft text-danger" };

/**
 * One month, day by day. `words`: PRESENT, LEAVE, ABSENT, none, earlier, later
 * and `week`, in the reader's language. A day nobody marked shows only its number.
 */
export default function MonthView({ month, days, words, back, onBack, today, nepali = false }) {
  const count = countDays(month, days);
  const digits = (number) => (nepali ? toNepaliDigits(number) : number);
  const marked = count.PRESENT + count.LEAVE + count.ABSENT;
  return (
    <section className="card px-2 py-4 sm:p-5" aria-labelledby="attendance-month">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-ghost btn-sm" aria-label={words.earlier} disabled={back >= 11} onClick={() => onBack(back + 1)}><ChevronLeft aria-hidden size={20} /></button>
        <h2 id="attendance-month" aria-live="polite">{month.title}</h2>
        <button type="button" className="btn btn-ghost btn-sm" aria-label={words.later} disabled={back === 0} onClick={() => onBack(back - 1)}><ChevronRight aria-hidden size={20} /></button>
      </div>
      <div className="mt-3 grid grid-cols-7 gap-0.5 text-center sm:gap-1">
        {words.week.map((name) => <span key={name} aria-hidden className="pb-1 text-xs text-muted">{name}</span>)}
        {Array.from({ length: month.weekday }, (_, index) => <span key={`gap-${index}`} />)}
        {month.days.map((day, index) => (
          <span key={day} className={`min-w-0 rounded-control py-1.5 ${LOOK[days[day]] || "text-subtle"} ${day === today ? "ring-2 ring-inset ring-brand" : ""}`}>
            <strong className="block text-base leading-tight">{digits(index + 1)}</strong>
            <span className="block min-h-4 truncate text-2xs leading-4">{words[days[day]] || ""}</span>
          </span>
        ))}
      </div>
      {marked ? (
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 px-2 text-ink sm:px-0">
          {["PRESENT", "LEAVE", "ABSENT"].map((status) => <span key={status}><strong>{digits(count[status])}</strong> {words[status]}</span>)}
        </p>
      ) : <p className="mt-4 px-2 text-sm text-muted sm:px-0">{words.none}</p>}
    </section>
  );
}
