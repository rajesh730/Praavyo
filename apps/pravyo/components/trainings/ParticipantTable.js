"use client";

import { useMemo, useState } from "react";
import ListSearch from "@/components/shared/ListSearch";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";

const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true });
const KINDS = [["PRESENT", "Present", "badge-success"], ["ABSENT", "Absent", "badge-danger"], ["NONE", "Not marked", "badge-neutral"]];
const kindOf = (row) => row.attendance || "NONE";

/**
 * Everyone a school registered for a training: one line each, with the
 * attendance once it is marked and the certificate once it is issued.
 */
export default function ParticipantTable({ participants = [], certificates = [], teachers = false }) {
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState("");
  const [section, setSection] = useState("");
  const [kind, setKind] = useState("ALL");

  const certificateOf = useMemo(() => new Map(certificates.map((row) => [row.personId, row])), [certificates]);
  const valuesOf = (key) => [...new Set(participants.map((row) => row[key]).filter(Boolean))].sort(byName);
  const marked = participants.some((row) => row.attendance);
  const term = query.trim().toLowerCase();
  const matching = participants
    .filter((row) => (!grade || row.grade === grade) && (!section || row.section === section) && (kind === "ALL" || kindOf(row) === kind) && (!term || row.name.toLowerCase().includes(term)))
    .sort((a, b) => byName(a.grade || "", b.grade || "") || a.name.localeCompare(b.name));
  const [shown, more] = useShowMore(matching);
  const clear = () => { setQuery(""); setGrade(""); setSection(""); };

  return (
    <div className="space-y-3">
      <ListTabs label="Attendance" active={kind} onChange={setKind} tabs={[
        { key: "ALL", label: "All", count: participants.length },
        ...KINDS.map(([key, label]) => ({ key, label, count: participants.filter((row) => kindOf(row) === key).length })),
      ]} />
      {participants.length > 8 && (
        <ListSearch label={`Search ${teachers ? "teachers" : "students"}`} search={query} onSearch={setQuery} onClear={clear} selects={[
          !teachers && { name: "All grades", value: grade, onChange: setGrade, options: valuesOf("grade").map((value) => [value, value]) },
          { name: "All sections", value: section, onChange: setSection, options: valuesOf("section").map((value) => [value, `Section ${value}`]) },
        ]} />
      )}
      {shown.length === 0 ? <p className="py-4 text-center text-sm text-muted">Nobody matches.</p> : (
        <ul className="list m-0 list-none p-0">
          {shown.map((row) => {
            const certificate = certificateOf.get(row.id);
            const [, label, tone] = KINDS.find(([key]) => key === kindOf(row)) || KINDS[2];
            return (
              <li key={row.id} className="list-row">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{row.name}</span>
                  {!teachers && (row.grade || row.section) && <span className="block text-sm text-muted">{[row.grade, row.section && `Section ${row.section}`].filter(Boolean).join("\u00a0· ")}</span>}
                </span>
                {marked && <span className={`badge ${tone} shrink-0`}>{label}</span>}
                {certificate && <a href={certificate.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 shrink-0 items-center text-sm font-semibold text-brand-strong">Certificate</a>}
              </li>
            );
          })}
        </ul>
      )}
      {more}
    </div>
  );
}
