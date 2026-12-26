"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import useShowMore from "@pravyo/ui/showMore";
import { useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import AppDate from "@/components/common/AppDate";
import DatedRow from "@/components/shared/DatedRow";
import EmptyState from "@/components/shared/EmptyState";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { academicYearInCalendar } from "@/lib/shared/nepaliDate";

const ROWS = 10;
// Said only of a student whose other school is not known.
const MOVED = { TRANSFER_IN: "Transferred in", TRANSFERRED: "Transferred out", GRADUATED: "Graduated" };

// Grades are stored as "Grade 5" now and as "5" in older rows.
const gradeLabel = (grade) => (/^\d+$/.test(String(grade || "")) ? `Grade ${grade}` : grade || "");

/** Everyone who came or left, each once, with the other school if they moved. */
export function movements(people = [], transfers = [], type) {
  const byStudent = new Map(transfers.map((row) => [row.studentId, row]));
  const listed = new Set(people.map((person) => person.studentId));
  return [
    ...people.map((person) => ({ ...person, transfer: byStudent.get(person.studentId) })),
    ...transfers.filter((row) => !listed.has(row.studentId))
      .map((row) => ({ studentId: row.id, name: row.studentName, grade: row.grade, type, transfer: row })),
  ];
}

const stateWords = (event) =>
  (event.status === "CANCELLED" ? "Cancelled" : event.resultsPublished || event.status === "COMPLETED" ? "Finished" : "");

/** The year's events, the newest first. One the school runs and also joins is listed once. */
export function yearEvents(organized = [], participated = []) {
  const own = new Set(organized.map((event) => String(event.id)));
  return [
    ...organized.map((event) => ({ ...event, about: ["School event", stateWords(event)].filter(Boolean).join("\u00a0· ") })),
    ...participated.filter((event) => !own.has(String(event.id)))
      .map((event) => ({ ...event, about: event.scope === "PLATFORM" ? "Praavyo event" : "School event" })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));
}

/** One group of the report: how many in the heading, then the rows, in parts. */
function ReportList({ id, title, rows, children }) {
  const [shown, more] = useShowMore(rows, ROWS);
  if (!rows.length) return null;
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="mb-2 flex items-baseline gap-2 text-lg">
        {title} <span className="text-base font-normal text-muted">{rows.length}</span>
      </h2>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">{shown.map(children)}</ul>
      {more}
    </section>
  );
}

function PersonRow({ person, way }) {
  const { transfer } = person;
  const moved = transfer?.counterpartSchool ? `${way} ${transfer.counterpartSchool}` : MOVED[person.type];
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold text-ink">{person.name}</span>
        <span className="block break-words text-xs text-muted">{[gradeLabel(person.grade), moved].filter(Boolean).join("\u00a0· ")}</span>
      </span>
      {transfer?.date && <span className="shrink-0 pt-0.5 text-xs text-muted"><AppDate value={transfer.date} /></span>}
    </li>
  );
}

export function YearReport({ data, yearText, onYear }) {
  const came = movements(data.joined, data.transfers?.incoming, "TRANSFER_IN");
  const left = movements(data.left, data.transfers?.outgoing, "TRANSFERRED");
  const events = yearEvents(data.events?.organized, data.events?.participated);
  const year = data.selectedYearStart ?? "";
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0">Year report</h1>
        <select aria-label="School year" value={year} onChange={(event) => onYear(Number.parseInt(event.target.value, 10))} className="input !w-auto shrink-0">
          {data.years.map((item) => (
            <option key={item.yearStart} value={item.yearStart}>
              {yearText(item.yearStart, item.year)}{item.status === "ACTIVE" ? " (this year)" : ""}
            </option>
          ))}
        </select>
      </div>
      {!came.length && !left.length && !events.length && <EmptyState icon={CalendarDays} title="Nothing recorded for this year yet" />}
      {/* The parts of a list start again when another year is chosen. */}
      <ReportList key={`came-${year}`} id="students" title="Students who came" rows={came}>
        {(person) => <PersonRow key={person.studentId} person={person} way="From" />}
      </ReportList>
      <ReportList key={`left-${year}`} id="left" title="Students who left" rows={left}>
        {(person) => <PersonRow key={person.studentId} person={person} way="To" />}
      </ReportList>
      <ReportList key={`events-${year}`} id="events" title="Events" rows={events}>
        {(event) => (
          <DatedRow key={event.id} date={event.date}>
            <p className="break-words font-semibold text-ink">{event.title}</p>
            <p className="mt-0.5 text-sm text-muted">{event.about}</p>
          </DatedRow>
        )}
      </ReportList>
    </div>
  );
}

export default function SchoolAnalytics() {
  const section = useSearchParams().get("section");
  // Years follow the viewer's calendar: BS → "2083", AD → "2026".
  const { calendar } = useCalendarPreference();
  const [data, setData] = useState(null);
  // The chosen year is remembered until the page is refreshed.
  const [yearStart, setYearStart] = useRememberedState("analytics:year", null);
  const firstYear = useRef(yearStart);
  const [error, setError] = useState("");

  const load = useCallback(async (year) => {
    try {
      setError("");
      const res = await fetch(`/api/school/analytics${year == null ? "" : `?yearStart=${year}`}`, { cache: "no-store" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "The report could not be loaded.");
      setData(json.data);
      setYearStart(json.data?.selectedYearStart ?? null);
    } catch (reason) {
      setError(reason.message);
    }
  }, [setYearStart]);

  useEffect(() => { void Promise.resolve().then(() => load(firstYear.current)); }, [load]);

  // An older link may name a part of the report.
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && section) document.getElementById(section === "transfers" ? "students" : section)?.scrollIntoView({ block: "start" });
  }, [ready, section]);

  if (error && !data) return <AlertBanner type="error" message={error} />;
  if (!data) return <LoadingState title="Loading the report" />;
  if (!data.years?.length) {
    return <EmptyState icon={CalendarDays} title="No school year yet" description="Set the school year in Settings → Academic Setup." />;
  }
  return (
    <>
      {error && <AlertBanner type="error" message={error} className="mb-4" />}
      <YearReport data={data} yearText={(year, name) => academicYearInCalendar(year, calendar) || name} onYear={load} />
    </>
  );
}
