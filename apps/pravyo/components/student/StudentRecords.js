"use client";
/* eslint-disable @next/next/no-img-element -- writing covers use runtime media URLs. */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Download, Feather, Medal, Plus, School, TriangleAlert, Trophy } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import EmptyState from "@/components/shared/EmptyState";
import ReportMistake from "@/components/student/ReportMistake";
import MiniCertificate from "@/components/certificates/MiniCertificate";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import usePortfolioCertificates from "@/lib/client/usePortfolioCertificates";
import { readJson } from "@/lib/client/readJson";
import { formatPlacement } from "@/lib/shared/displayFormat";
import { academicYearInCalendar, formatMonthYear } from "@/lib/shared/nepaliDate";
import { settingsTab } from "@/lib/students/studentScreens";

const SCHOOL_STATUS = {
  CURRENT: ["Now", "badge-success"],
  PROMOTED: ["Promoted", "badge-brand"],
  RETAINED: ["Repeated", "badge-warning"],
  TRANSFERRED: ["Transferred", "badge-brand"],
  GRADUATED: ["Graduated", "badge-success"],
};
const PODIUM = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];

function schoolPeriod(entry, calendar) {
  const start = formatMonthYear(entry.startedAt, calendar);
  if (entry.status === "CURRENT") return start ? `Since ${start}` : "";
  const end = formatMonthYear(entry.endedAt, calendar);
  if (start && end) return `${start} – ${end}`;
  return start ? `From ${start}` : end ? `Until ${end}` : "";
}

/** The school year in the calendar of the dates beside it. */
const yearText = (start, saved, calendar) => academicYearInCalendar(start, calendar) || saved;

/** One kind of the student's own records, on its own page, by school year. */
export default function StudentRecords({ kind, lifelong = false, independent = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [year, setYear] = useState("ALL");
  const { calendar } = useCalendarPreference();

  useEffect(() => {
    let live = true;
    fetch("/api/student/history", { cache: "no-store" })
      .then(async (response) => {
        const payload = await readJson(response);
        if (!response.ok) throw new Error(payload.message || "Could not load this page.");
        if (live) setData(payload.data);
      })
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  if (error) return <AlertBanner type="error" message={error} />;
  if (!data) return <div role="status" aria-label="Loading" className="space-y-3"><div className="skeleton h-24 rounded-card" /><div className="skeleton h-24 rounded-card" /></div>;

  const all = { schools: data.journey, achievements: data.achievements, certificates: data.certificates, writing: data.writings }[kind];
  // Only the years this page has something in.
  const years = data.years.filter((row) => all.some((item) => String(item.academicYearStart) === String(row.yearStart)));
  const rows = year === "ALL" ? all : all.filter((item) => String(item.academicYearStart) === year);

  if (!all.length) {
    const empty = {
      schools: { icon: School, title: "No school yet", action: independent && ["Connect my school", settingsTab("school")] },
      achievements: { icon: Trophy, title: "No prizes yet", action: !lifelong && ["See events", "/student/events"] },
      certificates: { icon: Award, title: "Win your first certificate", text: "Join an event. Your certificate comes here by itself.", action: !lifelong && ["See events", "/student/events"] },
      writing: { icon: Feather, title: "No published writing yet", action: !lifelong && ["Write something", "/student/writing"] },
    }[kind];
    return (
      <div className="card p-4 text-center">
        <EmptyState icon={empty.icon} title={empty.title} description={empty.text} />
        {empty.action && <Link href={empty.action[1]} className="btn btn-primary mb-2 mt-4">{empty.action[0]}</Link>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* The calendar itself is chosen in Settings. */}
      {years.length > 1 && (
        <select aria-label="School year" className="input w-auto" value={year} onChange={(event) => setYear(event.target.value)}>
          <option value="ALL">All years</option>
          {years.map((row) => <option key={row.yearStart} value={String(row.yearStart)}>{yearText(row.yearStart, row.year, calendar)}</option>)}
        </select>
      )}
      {kind === "schools" && <Schools rows={rows} calendar={calendar} />}
      {kind === "achievements" && <Achievements rows={rows} calendar={calendar} />}
      {kind === "certificates" && <Certificates rows={rows} calendar={calendar} name={data.student?.name || ""} />}
      {kind === "writing" && <Writing rows={rows} calendar={calendar} />}
    </div>
  );
}

function Schools({ rows, calendar }) {
  return (
    <ol className="card divide-y divide-line">
      {rows.map((entry, index) => {
        const [label, tone] = SCHOOL_STATUS[entry.status] || SCHOOL_STATUS.CURRENT;
        return (
          <li key={`${entry.school}-${entry.academicYearStart}-${index}`} className="flex items-start gap-4 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-strong"><School aria-hidden size={20} /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base">{entry.grade}</h2>
                <span className={`badge ${tone} text-xs`}>{label}</span>
              </div>
              <p className="text-sm text-ink">{entry.schoolName}</p>
              <p className="mt-0.5 text-sm text-muted">{[yearText(entry.academicYearStart, entry.academicYear, calendar), schoolPeriod(entry, calendar)].filter(Boolean).join("\u00a0· ")}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Achievements({ rows, calendar }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => {
        const placement = String(row.placement || "").toUpperCase();
        const won = PODIUM.includes(placement);
        const Icon = placement === "WINNER" ? Trophy : won ? Medal : Award;
        return (
          <li key={row.id} className="card flex flex-col items-center p-5 text-center">
            <span className={`flex h-16 w-16 items-center justify-center rounded-full ${won ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand-strong"}`}><Icon aria-hidden size={30} /></span>
            <p className={`mt-3 text-sm font-semibold ${won ? "text-warning" : "text-brand-strong"}`}>{formatPlacement(row.placement || "PARTICIPANT")}</p>
            <h2 className="mt-1 text-base [overflow-wrap:anywhere]">{row.eventTitle || row.title}</h2>
            <p className="mt-1 text-sm text-muted">{[row.schoolName, row.awardedAt && formatMonthYear(row.awardedAt, calendar)].filter(Boolean).join("\u00a0· ")}</p>
            {row.certificateUrl && <a href={row.certificateUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-4">View certificate</a>}
          </li>
        );
      })}
    </ul>
  );
}

const CERTIFICATE_KIND = { TRAINING: "Training", PERFORMANCE: "Performance" };

function Certificates({ rows, calendar, name }) {
  const portfolio = usePortfolioCertificates();
  const [reporting, setReporting] = useState(null);
  return (
    <>
      {portfolio.error && <AlertBanner type="error" message={portfolio.error} />}
      <ul className="grid gap-3 md:grid-cols-2">
        {rows.map((row) => {
          const title = row.eventTitle || row.title;
          const result = CERTIFICATE_KIND[row.kind] || formatPlacement(row.placement || "PARTICIPANT");
          const won = PODIUM.includes(String(row.placement || "").toUpperCase());
          const canAdd = portfolio.certificates?.some((item) => item.id === row.id && !item.added);
          return (
            <li key={row.id} className="card flex gap-4 p-3 sm:p-4">
              <a href={row.certificateUrl} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden className="w-28 shrink-0 self-start sm:w-32"><MiniCertificate name={name} result={result} title={title} /></a>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-1">
                  <p className={`flex min-h-10 items-center gap-1.5 text-sm font-semibold ${won ? "text-warning" : "text-brand-strong"}`}>{won ? <Trophy aria-hidden size={16} /> : <Award aria-hidden size={16} />} {result}</p>
                  <OptionsMenu label={`Options for ${title}`} title={title} options={[
                    canAdd && { label: "Add to portfolio", icon: Plus, disabled: portfolio.busy, onSelect: () => portfolio.add([row.id]) },
                    { label: "Report a mistake", icon: TriangleAlert, onSelect: () => setReporting({ id: row.id, title }) },
                  ]} />
                </div>
                <h2 className="text-lg [overflow-wrap:anywhere] first-letter:uppercase">{title}</h2>
                {row.schoolName && <p className="mt-1 text-sm text-body">{row.schoolName}</p>}
                {row.awardedAt && <p className="text-sm text-muted">{formatMonthYear(row.awardedAt, calendar)}</p>}
                <div className="mt-auto flex gap-2 pt-3">
                  <a href={row.certificateUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm flex-1 sm:flex-none">View</a>
                  <a href={`${row.certificateUrl}?download=pdf`} target="_blank" rel="noreferrer" aria-label={`Download ${title}`} title="Download" className="btn btn-secondary btn-sm"><Download aria-hidden size={17} /></a>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {reporting && <ReportMistake key={reporting.id} kind="CERTIFICATE" id={reporting.id} title={reporting.title} onClose={() => setReporting(null)} />}
    </>
  );
}

function Writing({ rows, calendar }) {
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={`/student/journey/writing/${row.id}`} className="card flex h-full flex-col overflow-hidden transition-colors hover:border-brand-line">
            {row.coverUrl
              ? <img src={row.coverUrl} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
              : <span className="flex aspect-[4/3] w-full items-center justify-center bg-brand-soft text-brand-strong"><Feather aria-hidden size={32} /></span>}
            <span className="block p-3">
              <span className="line-clamp-2 font-semibold text-ink">{row.title}</span>
              <span className="mt-1 block text-sm text-muted">{row.date && formatMonthYear(row.date, calendar)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
