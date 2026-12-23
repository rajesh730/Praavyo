"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Ban, ChevronRight, Link2, Trophy, UserRound } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import PersonPhoto from "@/components/profile/PersonPhoto";
import StatTile from "@/components/ui/StatTile";
import AppDate from "@/components/common/AppDate";
import { SELF_SIGNUP_GRADES } from "@pravyo/core/independentStudents";

const EMPTY = { q: "", grade: "", school: "", status: "INDEPENDENT", page: 1 };
export default function IndependentStudentsPanel() {
  const [filters, setFilters] = useState(EMPTY);
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  const set = (change) => setFilters((current) => ({ ...current, page: 1, ...change }));

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams({ summary: "1" });
      Object.entries(filters).forEach(([key, value]) => value && params.set(key, String(value)));
      const response = await fetch(`/api/admin/independent-students?${params}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not load the students.");
      setData(payload.data);
      setSummary(payload.data.summary);
    } catch (reasonForFailure) {
      setError(reasonForFailure.message);
    }
  }, [filters]);

  useEffect(() => {
    // Fetching on filter change is this panel's whole job.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}

      {summary && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile icon={UserRound} label="Independent students now" value={summary.students} />
          <StatTile icon={Trophy} label="Joined an event on their own" value={summary.joinedEvent} accent="amber" />
          <StatTile icon={Link2} label="Connected to a school" value={summary.connected} accent="emerald" />
          <StatTile icon={Ban} label="Blocked" value={summary.blocked} accent="slate" />
        </div>
      )}

      {summary?.schools.length > 0 && (
        <section className="card overflow-hidden">
          <div className="border-b border-line p-4">
            <h2 className="font-semibold text-ink">Schools to approach</h2>
            <p className="mt-1 text-sm text-muted">School names as students typed them, not confirmed. Tell a school the number only, never the students&apos; names.</p>
          </div>
          <ul className="max-h-72 divide-y divide-line overflow-y-auto">
            {summary.schools.map((school) => (
              <li key={school.name}>
                <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface-2" aria-pressed={filters.school === school.name} onClick={() => set({ school: filters.school === school.name ? "" : school.name })}>
                  <span className="min-w-0 text-sm font-medium text-ink [overflow-wrap:anywhere]">
                    {school.name} {school.onPraavyo && <span className="badge badge-success">On Praavyo</span>}
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{school.students} student{school.students === 1 ? "" : "s"}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card overflow-hidden">
        <form className="grid gap-3 border-b border-line p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end" onSubmit={(event) => { event.preventDefault(); set({ q: search.trim() }); }}>
          <label className="block">
            <span className="label">Search</span>
            <input name="student-search" className="input w-full" value={search} placeholder="Name, email, phone or Praavyo ID" onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label className="block">
            <span className="label">Grade</span>
            <select className="input w-full" value={filters.grade} onChange={(event) => set({ grade: event.target.value })}>
              <option value="">All grades</option>
              {SELF_SIGNUP_GRADES.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">Show</span>
            <select className="input w-full" value={filters.status} onChange={(event) => set({ status: event.target.value })}>
              <option value="INDEPENDENT">Active</option>
              <option value="BLOCKED">Blocked</option>
            </select>
          </label>
          <button type="submit" className="btn btn-secondary">Search</button>
        </form>
        {filters.school && (
          <p className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-sm text-body">
            School: <strong>{filters.school}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ school: "" })}>Show all schools</button>
          </p>
        )}

        {!data && !error && <p className="p-6 text-center text-sm text-muted">Loading students…</p>}
        {data?.items.length === 0 && <p className="p-6 text-center text-sm text-muted">No students here.</p>}
        <ul className="divide-y divide-line">
          {data?.items.map((student) => (
            <li key={student.id}>
              <Link href={`/admin/independent-students/${student.id}`} className="flex items-center gap-3 p-4 transition-colors hover:bg-surface-2">
                <PersonPhoto name={student.name} url={student.photoUrl} size={44} />
                <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                  <span className="block font-semibold text-ink">
                    {student.name} {student.profilePublic && <span className="badge badge-success">Public profile</span>}
                  </span>
                  <span className="block text-muted">{student.grade}{student.schoolName && ` · ${student.schoolName}`} · joined <AppDate value={student.joinedAt} /></span>
                </span>
                <ChevronRight aria-hidden className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        {data && data.pages > 1 && (
          <div className="flex items-center justify-between gap-3 border-t border-line p-3 text-sm">
            <span className="text-muted">{data.total} students · page {data.page} of {data.pages}</span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary btn-sm" disabled={data.page <= 1} onClick={() => set({ page: data.page - 1 })}>Newer</button>
              <button type="button" className="btn btn-secondary btn-sm" disabled={data.page >= data.pages} onClick={() => set({ page: data.page + 1 })}>Older</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
