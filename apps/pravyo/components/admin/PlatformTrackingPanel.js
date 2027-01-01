"use client";

import { useState } from "react";
import { Building2, CalendarDays, ChevronDown, ClipboardCheck, GraduationCap, History, Presentation, RefreshCw, School, ShieldUser, UserRound, Users } from "lucide-react";
import { formatDate, formatTime } from "@pravyo/core/nepaliDate";
import { Meters, PeriodBars, number } from "@/components/admin/PeriodChart";
import EmptyState from "@/components/shared/EmptyState";
import FactList from "@/components/shared/FactList";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import AlertBanner from "@/components/ui/AlertBanner";
import { TRACKING, byDay } from "@/lib/admin/tracking";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { PERIODS, spanName } from "@/lib/shared/periods";

// As many as one address answers with (lib/admin/trackingQuery.js).
const PAGE_SIZE = 50;

/** The picture of a row: the area of an action, or the kind of account. */
const ICONS = {
  Schools: School, Students: GraduationCap, Results: ClipboardCheck, Events: CalendarDays, Organisations: Building2,
  SCHOOL_ADMIN: School, TEACHER: Presentation, STUDENT: GraduationCap, PARENT: Users, ORGANIZER: Building2, SUPER_ADMIN: ShieldUser,
};

/** "09:05 AM", and with its day in a list that is not of one day. */
const moment = (at, calendar, dated) => [dated && formatDate(at, calendar, { withYear: false }), formatTime(at, calendar)].filter(Boolean).join(", ");

function Row({ at, kind, bad, what, count, about, failed, facts, attempts = [], more = 0, calendar, dated }) {
  const Icon = ICONS[kind] || UserRound;
  const who = about.filter(Boolean).join("\u00a0· ");
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
        <span className={`grid size-9 shrink-0 place-items-center rounded-full ${bad ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand"}`}><Icon aria-hidden className="size-4.5" /></span>
        <span className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_9rem] md:items-center md:gap-4">
          <span className="block break-words text-sm font-semibold text-ink">
            {what}
            {count && <span className="font-normal text-muted"> {count}</span>}
            {failed && <> <span className="badge badge-danger">Failed</span></>}
          </span>
          <span className="break-words text-xs text-muted md:text-sm">{who}</span>
          <span className="whitespace-nowrap text-xs tabular-nums text-muted md:text-right md:text-sm">
            {who && <span className="md:hidden">{"\u00a0· "}</span>}{moment(at, calendar, dated)}
          </span>
        </span>
        <ChevronDown aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 border-t border-line bg-surface-2 px-4 py-3">
        <FactList facts={facts} />
        {attempts.length > 0 && (
          <ul className="m-0 list-none space-y-1 p-0 text-sm">
            {attempts.map((attempt) => (
              <li key={attempt.at} className="flex gap-3">
                <span className={`${dated ? "w-36" : "w-24"} shrink-0 tabular-nums text-ink`}>{moment(attempt.at, calendar, dated)}</span>
                <span className="min-w-0 break-words text-muted">{[attempt.device, attempt.ip].filter(Boolean).join("\u00a0· ")}</span>
              </li>
            ))}
            {more > 0 && <li className="text-muted">and {more} earlier</li>}
          </ul>
        )}
      </div>
    </details>
  );
}

/** What happened, one line each under its day (or period: `dated`). The rest of a row opens under it. */
export function TrackingDays({ days, calendar, dated = false }) {
  return days.map(([day, date, rows]) => (
    <section key={date}>
      <h2 className="mb-2 text-sm font-semibold text-ink">{day} <span className="font-normal text-muted">{date}</span></h2>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {rows.map(({ id, ...row }) => <li key={id}><Row {...row} calendar={calendar} dated={dated} /></li>)}
      </ul>
    </section>
  ));
}

/** The numbers of the chosen period, and the chart that chooses it. */
export function TrackingNumbers({ kind, data, period, chosen, onPeriod, onChoose, calendar }) {
  const { chart, totals, meters } = TRACKING[kind];
  return (
    <section className={`card grid gap-6 p-4 ${chart ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`} aria-label="Numbers">
      {chart && (
        <div className="min-w-0 space-y-4">
          <select aria-label="Period" className="w-44 max-sm:w-full" value={period} onChange={(event) => onPeriod(event.target.value)}>
            {Object.entries(PERIODS).map(([key, { each }]) => <option key={key} value={key}>{each}</option>)}
          </select>
          <PeriodBars kind={period} spans={data.spans} name={chart} chosen={chosen.start} onChoose={onChoose} calendar={calendar} />
        </div>
      )}
      <dl className="m-0 flex flex-wrap gap-x-8 gap-y-3">
        {totals(data).map(([name, value]) => (
          <div key={name}><dt className="text-sm text-muted">{name}</dt><dd className="m-0 text-2xl font-bold tabular-nums text-ink">{number(value)}</dd></div>
        ))}
        <div className="w-full"><Meters rows={meters(data)} /></div>
      </dl>
    </section>
  );
}

/** One of the three lists of Activity & Sign-ins (`kind`: a key of TRACKING). */
export default function PlatformTrackingPanel({ kind, initialSchool = "" }) {
  const { label, search: hint, url, filters: filtersOf, row, chart, byDay: dayByDay } = TRACKING[kind];
  const { calendar } = useCalendarPreference();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(() => initialSchool ? { school: initialSchool } : {});
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState("day");
  const [at, setAt] = useState("");
  const schools = useAnswer("/api/schools/list").answer?.schools || [];
  const asked = Object.entries({ ...filters, q: search.trim() }).filter(([, value]) => value);
  const { answer: data, error, loading, again } = useAnswer(url(new URLSearchParams([...asked, ...(chart ? [["period", period], ["at", at], ["calendar", calendar]] : []), ["page", page]])), { wait: search ? 300 : 0 });

  const choose = (key, value) => {
    // The actions on offer belong to the chosen area.
    setFilters((now) => ({ ...now, [key]: value, ...(key === "group" && { action: "" }) }));
    setPage(1);
  };
  const clear = () => { setFilters({}); setSearch(""); setPage(1); };
  const selects = [
    ...filtersOf(filters),
    { key: "school", name: "All schools", options: schools.map((school) => [school._id, school.schoolName || school.email]) },
  ].map(({ key, ...select }) => ({ ...select, value: filters[key] || "", onChange: (value) => choose(key, value) }));

  // The bars of the period before stay until the new ones are here.
  const spans = data?.spans;
  const drawn = Object.keys(PERIODS).find((key) => key === data?.period) || period;
  const chosen = spans?.find(({ start }) => start === at) || spans?.at(-1);
  const isNow = chosen && chosen === spans.at(-1);
  const rows = data?.items.map((item) => row(item, calendar)) || [];
  const days = !rows.length || dayByDay || drawn === "day"
    ? byDay(rows, calendar)
    : [[isNow ? PERIODS[drawn].now : "", spanName(drawn, chosen, calendar), rows]];

  return (
    <div className="space-y-5">
      <h1 className="sr-only">{label}</h1>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <ListSearch
            folded
            label={hint}
            search={search}
            onSearch={(value) => { setSearch(value); setPage(1); }}
            onClear={clear}
            selects={selects}
          />
        </div>
        <button type="button" className="btn-icon shrink-0" aria-label="Refresh" title="Refresh" disabled={loading} onClick={again}><RefreshCw aria-hidden /></button>
      </div>

      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <div className="card space-y-3 p-4">{[1, 2, 3].map((line) => <div key={line} className="skeleton h-10 w-full" />)}</div>}
      {data && (
        <div aria-busy={loading} className={loading ? "opacity-60" : ""}>
          <TrackingNumbers
            kind={kind}
            data={data}
            period={drawn}
            chosen={chosen}
            onPeriod={(value) => { setPeriod(value); setAt(""); setPage(1); }}
            onChoose={(start) => { setAt(start); setPage(1); }}
            calendar={calendar}
          />
        </div>
      )}
      {data?.items.length === 0 && (
        <div className="card">
          <EmptyState icon={History} title={`${asked.length ? "Nothing found" : "Nothing recorded"}${chosen ? `: ${isNow ? PERIODS[drawn].now.toLowerCase() : spanName(drawn, chosen, calendar)}` : ""}`} />
        </div>
      )}
      {data?.items.length > 0 && (
        <div aria-busy={loading} className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          <TrackingDays days={days} calendar={calendar} dated={!dayByDay && drawn !== "day"} />
          <PaginationControls
            currentPage={data.page}
            totalPages={data.pages}
            onPageChange={setPage}
            totalItems={data.total}
            start={(data.page - 1) * PAGE_SIZE + 1}
            end={Math.min(data.page * PAGE_SIZE, data.total)}
          />
          {data.page === data.pages && !asked.length && (
            <p className="text-center text-xs text-muted">Recorded since {formatDate(data.trackingSince, calendar)}</p>
          )}
        </div>
      )}
    </div>
  );
}
