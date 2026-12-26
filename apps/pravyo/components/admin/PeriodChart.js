"use client";

import { useState } from "react";
import { PERIODS, spanName, spanTick } from "@/lib/shared/periods";

/** A number for reading; what is not known is a dash, never 0. */
export const number = (value) => (value === null || value === undefined ? "–" : value.toLocaleString("en-US"));
const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/**
 * One bar for each span: `spans` is [{ start, end, value }, …], oldest first. A
 * tap chooses the span (`chosen`: its start) whose numbers the screen shows.
 */
export function PeriodBars({ kind, spans, name, chosen, onChoose, calendar }) {
  const [pointed, setPointed] = useState(null);
  const most = Math.max(...spans.map(({ value }) => value || 0));
  const busiest = most > 0 && spans.find(({ value }) => value === most);
  const shown = spans.find(({ start }) => start === (pointed || chosen)) || spans.at(-1);
  // Few bars carry their number; many show it above the chart when pointed at.
  const roomy = spans.length <= 12;
  const { step } = PERIODS[kind];
  return (
    <div>
      <p className="flex flex-wrap justify-between gap-x-4 text-sm text-muted">
        <span aria-live="polite">{spanName(kind, shown, calendar)}: <strong className="text-ink">{number(shown.value)}</strong></span>
        {busiest && <span>Busiest: {spanName(kind, busiest, calendar)}{!roomy && ` (${number(most)})`}</span>}
      </p>
      <div role="group" aria-label={name} className="mt-3 flex border-b border-line-strong" onPointerLeave={() => setPointed(null)}>
        {spans.map((span) => (
          <button
            key={span.start}
            type="button"
            aria-pressed={span.start === chosen}
            aria-label={`${spanName(kind, span, calendar)}: ${number(span.value)}`}
            onClick={() => onChoose(span.start)}
            onPointerEnter={() => setPointed(span.start)}
            onFocus={() => setPointed(span.start)}
            onBlur={() => setPointed(null)}
            className={`flex h-40 min-w-0 flex-1 flex-col items-center justify-end rounded-t px-px pt-6 ${span.start === chosen ? "bg-brand-soft" : "hover:bg-canvas"}`}
          >
            {roomy && span.value > 0 && <span className="text-xs font-semibold tabular-nums text-ink">{short.format(span.value)}</span>}
            <span className="block w-full max-w-6 shrink-0 rounded-t bg-brand" style={{ height: span.value ? `max(3px, ${(span.value / most) * 100}%)` : 0 }} />
          </button>
        ))}
      </div>
      <div aria-hidden className="flex pt-1 text-xs text-muted">
        {spans.map((span, at) => (
          <span key={span.start} className={`flex min-w-0 flex-1 justify-center whitespace-nowrap ${span.start === chosen ? "font-bold text-ink" : ""}`}>
            {(spans.length - 1 - at) % step === 0 ? spanTick(kind, span, calendar) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Names with a bar and a number each: `rows` is [[name, value], …]. The longest bar is the greatest. */
export function Meters({ rows }) {
  const most = Math.max(1, ...rows.map(([, value]) => value || 0));
  return (
    <dl className="m-0 space-y-2.5 text-sm">
      {rows.map(([name, value]) => (
        <div key={name}>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-body">{name}</dt>
            <dd className="m-0 font-semibold tabular-nums text-ink">{number(value)}</dd>
          </div>
          <Meter value={value} most={most} />
        </div>
      ))}
    </dl>
  );
}

export function Meter({ value, most }) {
  return (
    <div aria-hidden className="mt-1 h-1.5 rounded-full bg-canvas">
      <div className="h-full rounded-full bg-brand" style={{ width: `${((value || 0) / Math.max(1, most)) * 100}%` }} />
    </div>
  );
}
