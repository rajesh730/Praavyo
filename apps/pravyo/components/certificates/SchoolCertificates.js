"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { ChevronRight, Printer } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { plural } from "@/lib/shared/plural";

/**
 * The school's certificate register: every certificate it has issued,
 * narrowed by academic year → type → the event → award → grade, plus a name
 * or code search. "Basketball competition of 2081 BS" is: year 2081 BS, event
 * Basketball competition.
 *
 * Filters are remembered until the page is refreshed. The visible rows can
 * be printed together (the bulk print page takes up to 80 at a time).
 */

const PAGE_SIZE = 25;
const PRINT_BATCH = 80;

const TYPES = [["COMPETITION", "Competitions"], ["PROGRAM", "Performance programs"], ["TRAINING", "Trainings"]];

const AWARD_ORDER = ["WINNER", "RUNNER_UP", "THIRD_PLACE", "FINALIST", "MERIT", "SPECIAL_MENTION", "PARTICIPANT"];
const AWARD_TONE = {
  WINNER: "badge-warning",
  RUNNER_UP: "badge-brand",
  THIRD_PLACE: "badge-brand",
  FINALIST: "badge-success",
  MERIT: "badge-success",
  SPECIAL_MENTION: "badge-success",
  PARTICIPANT: "badge-neutral",
};

const gradeSort = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

/** Name search: the start of any word ("ri" → Riyan Shrestha); codes match anywhere. */
function matches(row, term) {
  if (!term) return true;
  const t = term.toLowerCase();
  const words = `${row.recipient} ${row.sourceTitle} ${row.performanceTitle}`.toLowerCase().split(/\s+/);
  if (words.some((word) => word.startsWith(t))) return true;
  if (`${row.recipient}`.toLowerCase().startsWith(t)) return true;
  return row.code.toLowerCase().includes(t);
}

export default function SchoolCertificates() {
  const { data: session, status } = useSession();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [year, setYear] = useRememberedState("certificates:year", "");
  const [type, setType] = useRememberedState("certificates:type", "");
  const [source, setSource] = useRememberedState("certificates:source", "");
  const [award, setAward] = useRememberedState("certificates:award", "");
  const [grade, setGrade] = useRememberedState("certificates:grade", "");
  const [query, setQuery] = useRememberedState("certificates:query", "");
  const [page, setPage] = useState(0);

  const isSchool = status === "authenticated" && session?.user?.role === "SCHOOL_ADMIN";
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isSchool) return undefined;
    let live = true;
    fetch("/api/school/certificates", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || "Certificates could not load.");
        if (live) setRows(payload.certificates || []);
      })
      .catch((loadError) => live && setError(loadError.message || "Certificates could not load."))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [isSchool, reloadKey]);

  const retry = () => {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  };
  // Still waiting: the session, or (for a school) the first load.
  const waiting = status === "loading" || (isSchool && loading);

  // ----- filter options, each narrowed by the filters before it -----
  const years = useMemo(() => {
    const map = new Map();
    rows.forEach((row) => map.set(String(row.yearStart), row.yearLabel));
    return [...map.entries()].sort((a, b) => Number(b[0]) - Number(a[0]));
  }, [rows]);

  const inYearAndType = useMemo(
    () => rows.filter((row) => (!year || String(row.yearStart) === year) && (!type || row.kind === type)),
    [rows, year, type]
  );

  const sources = useMemo(() => {
    const map = new Map();
    inYearAndType.forEach((row) => {
      const key = row.sourceId || row.sourceTitle;
      const entry = map.get(key) || { key, title: row.sourceTitle, kind: row.kind, count: 0, date: row.eventDate };
      entry.count += 1;
      map.set(key, entry);
    });
    return [...map.values()].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [inYearAndType]);

  // A remembered event that the filters before it no longer offer.
  const sourceValid = !source || sources.some((s) => s.key === source);
  const activeSource = sourceValid ? source : "";

  const inSource = useMemo(
    () => inYearAndType.filter((row) => !activeSource || (row.sourceId || row.sourceTitle) === activeSource),
    [inYearAndType, activeSource]
  );
  const awards = useMemo(() => {
    const present = new Map(inSource.map((row) => [row.placement, row.placementLabel]));
    return AWARD_ORDER.filter((key) => present.has(key)).map((key) => [key, present.get(key)]);
  }, [inSource]);
  const grades = useMemo(() => [...new Set(inSource.map((row) => row.grade).filter(Boolean))].sort(gradeSort), [inSource]);

  const visible = useMemo(() => {
    const term = query.trim();
    return inSource.filter(
      (row) => (!award || row.placement === award) && (!grade || row.grade === grade) && matches(row, term)
    );
  }, [inSource, award, grade, query]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = visible.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const reset = (fn) => (value) => {
    fn(value);
    setPage(0);
  };
  const clearAll = () => {
    setYear("");
    setType("");
    setSource("");
    setAward("");
    setGrade("");
    setQuery("");
    setPage(0);
  };

  const batches = [];
  for (let i = 0; i < visible.length; i += PRINT_BATCH) batches.push(visible.slice(i, i + PRINT_BATCH));

  return (
    <div className="space-y-4">
      <h1>Certificates</h1>
      {!waiting && !isSchool ? (
        <AlertBanner type="error" title="School administrator access required" message="Only a school administrator can view the school's certificate register." />
      ) : waiting ? (
        <LoadingState title="Loading certificates" message="Preparing the certificate register." />
      ) : error ? (
        <EmptyState title="Certificates unavailable" description={error} actionLabel="Try again" onAction={retry} />
      ) : rows.length === 0 ? (
        <EmptyState title="No certificates yet" description="They appear here when an event, program or training publishes its result." />
      ) : (
        <>
          <ListSearch
            label="Search name or code"
            search={query}
            onSearch={reset(setQuery)}
            onClear={clearAll}
            selects={[
              { name: "All years", value: year, onChange: (value) => { reset(setYear)(value); setSource(""); }, options: years },
              { name: "All types", value: type, onChange: (value) => { reset(setType)(value); setSource(""); }, options: TYPES.filter(([key]) => rows.some(({ kind }) => kind === key)) },
              { name: "All events", value: activeSource, onChange: reset(setSource), options: sources.map(({ key, title, count }) => [key, `${title} (${count})`]) },
              { name: "All awards", value: award, onChange: reset(setAward), options: awards },
              { name: "All grades", value: grade, onChange: reset(setGrade), options: grades.map((name) => [name, name]) },
            ]}
          />

          {visible.length === 0 ? (
            <div className="card"><EmptyState title="No certificates match" /></div>
          ) : (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">{plural(visible.length, "certificate")}</p>
                <div className="flex flex-wrap gap-2">
                  {batches.slice(0, 3).map((batch, index) => (
                    <a key={index} href={`/certificates/bulk?ids=${batch.map((row) => row._id).join(",")}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                      <Printer aria-hidden /> {batches.length === 1 ? "Print all" : `Print ${index * PRINT_BATCH + 1}–${index * PRINT_BATCH + batch.length}`}
                    </a>
                  ))}
                  {batches.length > 3 && <span className="self-center text-xs text-muted">Choose a filter to print the rest.</span>}
                </div>
              </div>

              {/* Wide screens: the table. */}
              <table className="card hidden w-full overflow-hidden text-left text-sm md:table">
                <thead className="border-b border-line bg-surface-2 text-xs font-semibold text-muted">
                  <tr>
                    {["Name", "Grade", "Event", "Award", "Issued"].map((name) => <th key={name} scope="col" className="px-4 py-3">{name}</th>)}
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Certificate</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((row) => (
                    <tr key={row._id} className="align-top hover:bg-surface-2">
                      <td className="px-4 py-3 font-semibold text-ink">{row.recipient}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink">{[row.grade, row.section].filter(Boolean).join(" · ") || (row.isTeam ? "Team" : "")}</td>
                      <td className="px-4 py-3">
                        <span className="block font-semibold text-ink">{row.sourceTitle}</span>
                        {row.performanceTitle && <span className="block text-xs text-muted">{row.performanceTitle}</span>}
                      </td>
                      <td className="px-4 py-3"><span className={`badge ${AWARD_TONE[row.placement] || "badge-neutral"} whitespace-nowrap`}>{row.placementLabel}</span></td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="block text-ink"><AppDate value={row.issuedAt} /></span>
                        {row.code && <span className="block font-mono text-2xs text-muted">{row.code}</span>}
                      </td>
                      <td className="px-4 py-3 text-right"><Link href={row.url} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">View</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <ul className="list m-0 list-none divide-y divide-line p-0 md:hidden">
                {shown.map((row) => <CertificateRow key={row._id} certificate={row} />)}
              </ul>

              <PaginationControls
                currentPage={current + 1}
                totalPages={pages}
                onPageChange={(next) => setPage(next - 1)}
                totalItems={visible.length}
                start={current * PAGE_SIZE + 1}
                end={current * PAGE_SIZE + shown.length}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** One certificate on a phone: the whole row opens it. */
export function CertificateRow({ certificate }) {
  const { recipient, grade, section, isTeam, sourceTitle, performanceTitle, placement, placementLabel, url } = certificate;
  return (
    <li>
      <Link href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3.5">
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{recipient}</span>
          <span className="block break-words text-sm text-muted">{[[grade, section].filter(Boolean).join(" ") || (isTeam && "Team"), sourceTitle, performanceTitle].filter(Boolean).join(" · ")}</span>
        </span>
        <span className={`badge ${AWARD_TONE[placement] || "badge-neutral"} shrink-0 ${placement === "PARTICIPANT" ? "max-sm:hidden" : ""}`}>{placementLabel}</span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}
