"use client";

import { useState } from "react";
import { ChevronDown, History, RefreshCw } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import { formatDate, formatTime } from "@pravyo/core/nepaliDate";
import EmptyState from "@/components/shared/EmptyState";
import FactList from "@/components/shared/FactList";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import AlertBanner from "@/components/ui/AlertBanner";
import { TRACKING, byDay } from "@/lib/admin/tracking";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

// As many as one address answers with (lib/admin/trackingQuery.js).
const PAGE_SIZE = 50;

/** What happened, one line each under its day. The rest of a row opens under it. */
export function TrackingDays({ days, calendar }) {
  return days.map(([day, rows]) => (
    <section key={day}>
      <h2 className="mb-2 text-sm font-semibold text-muted">{day}</h2>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {rows.map(({ id, at, what, about, failed, facts }) => (
          <li key={id}>
            <details className="group">
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold text-ink">{what}</span>
                  <span className="block break-words text-xs text-muted">{[...about, formatTime(at, calendar)].filter(Boolean).join("\u00a0· ")}</span>
                </span>
                {failed && <span className="badge badge-danger">Failed</span>}
                <ChevronDown aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <FactList facts={facts} className="border-t border-line bg-surface-2 px-4 py-3" />
            </details>
          </li>
        ))}
      </ul>
    </section>
  ));
}

/** One of the three lists of Activity & Sign-ins (`kind`: a key of TRACKING). */
export default function PlatformTrackingPanel({ kind }) {
  const { label, search: hint, url, filters: filtersOf, today, row } = TRACKING[kind];
  const { calendar } = useCalendarPreference();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const schools = useAnswer("/api/schools/list").answer?.schools || [];
  const asked = Object.entries({ ...filters, q: search.trim() }).filter(([, value]) => value);
  const { answer: data, error, loading, again } = useAnswer(url(new URLSearchParams([...asked, ["page", page]])), { wait: search ? 300 : 0 });

  const choose = (key, value) => {
    // The actions on offer belong to the chosen area.
    setFilters((now) => ({ ...now, [key]: value, ...(key === "group" && { action: "" }) }));
    setPage(1);
  };
  const clear = () => { setFilters({}); setSearch(""); setPage(1); };
  const selects = [
    { key: "school", name: "All schools", options: schools.map((school) => [school._id, school.schoolName || school.email]) },
    ...filtersOf(filters),
  ].map(({ key, name, options }) => ({ name, options, value: filters[key] || "", onChange: (value) => choose(key, value) }));

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{label}</h1>
      <div className="flex min-h-10 items-center justify-between gap-3">
        <p className="text-sm text-muted">{data && today(data)}</p>
        <button type="button" className="btn-icon" aria-label="Refresh" title="Refresh" disabled={loading} onClick={again}><RefreshCw aria-hidden /></button>
      </div>
      <ListSearch
        label={hint}
        search={search}
        onSearch={(value) => { setSearch(value); setPage(1); }}
        onClear={clear}
        selects={selects}
        childrenInUse={[filters.from, filters.to].filter(Boolean).length}
      >
        {[["from", "From", { max: filters.to }], ["to", "To", { min: filters.from }]].map(([key, name, limits]) => (
          <div key={key} className="w-64 max-sm:w-full">
            <DatePickerField aria-label={name} placeholder={`${name} any day`} value={filters[key] || ""} calendar={calendar} {...limits} onChange={(day) => choose(key, day)} />
          </div>
        ))}
      </ListSearch>

      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <div className="card space-y-3 p-4">{[1, 2, 3].map((line) => <div key={line} className="skeleton h-10 w-full" />)}</div>}
      {data?.items.length === 0 && <div className="card"><EmptyState icon={History} title={asked.length ? "Nothing found" : "Nothing recorded yet"} /></div>}
      {data?.items.length > 0 && (
        <div aria-busy={loading} className={`space-y-4 ${loading ? "opacity-60" : ""}`}>
          <TrackingDays days={byDay(data.items.map((item) => row(item, calendar)), calendar)} calendar={calendar} />
          <PaginationControls
            currentPage={data.page}
            totalPages={data.pages}
            onPageChange={setPage}
            totalItems={data.total}
            start={(data.page - 1) * PAGE_SIZE + 1}
            end={Math.min(data.page * PAGE_SIZE, data.total)}
          />
          {data.page === data.pages && !asked.length && (
            <p className="text-center text-xs text-muted">Recorded since {formatDate(data.trackingSince || data.summary?.trackingSince, calendar)}</p>
          )}
        </div>
      )}
    </div>
  );
}
