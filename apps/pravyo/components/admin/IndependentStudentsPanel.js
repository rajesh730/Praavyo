"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, School, UserRound } from "lucide-react";
import { SELF_SIGNUP_GRADES } from "@pravyo/core/independentStudents";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import PersonPhoto from "@/components/profile/PersonPhoto";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { plural } from "@/lib/shared/plural";

// As many as one address answers with (lib/admin/trackingQuery.js).
const PAGE_SIZE = 50;
// Fewer students than this are found faster by looking than by searching.
const FEW = 8;

/** "9 students · 4 joined an event", without zeros. The writing to read and the blocked ones open on a tap. */
export function StudentCounts({ summary: { students, joinedEvent, connected, blocked, toRead }, onBlocked, onToRead }) {
  const counts = [
    students > 0 && plural(students, "student"),
    joinedEvent > 0 && `${joinedEvent} joined an event`,
    connected > 0 && `${connected} now in a school`,
  ].filter(Boolean).join("\u00a0· ");
  if (!counts && !blocked && !toRead) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
      {counts}
      {toRead > 0 && <button type="button" onClick={onToRead} className="btn btn-secondary btn-sm">{toRead} to read</button>}
      {blocked > 0 && <button type="button" onClick={onBlocked} className="btn btn-soft-danger btn-sm">{blocked} blocked</button>}
    </p>
  );
}

export function StudentRow({ student }) {
  return (
    <li>
      <Link href={`/admin/independent-students/${student.id}`} className="list-row">
        <PersonPhoto name={student.name} url={student.photoUrl} size={44} />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <span className="block font-semibold text-ink">{student.name} {student.profilePublic && <span className="badge badge-success">Public profile</span>} {student.toRead > 0 && <span className="badge badge-warning">Writing to read</span>}</span>
          <span className="block text-sm text-muted">{[student.grade, student.schoolName].filter(Boolean).join("\u00a0· ")}&nbsp;· joined <AppDate value={student.joinedAt} /></span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

/** The schools students wrote when they joined, the most wanted first. A tap shows its students. */
export function SchoolsToApproach({ schools }) {
  const [shown, more] = useShowMore(schools);
  if (!schools.length) return null;
  return (
    <section>
      <p className="mb-3 text-sm text-muted">Names as students typed them. Tell a school the number only, never the students&apos; names.</p>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {shown.map((school) => (
          <li key={school.name}>
            <Link href={`/admin/independent-students?school=${encodeURIComponent(school.name)}`} className="list-row">
              <span className="min-w-0 flex-1 font-semibold text-ink [overflow-wrap:anywhere]">{school.name} {school.onPraavyo && <span className="badge badge-success">On Praavyo</span>}</span>
              <span className="shrink-0 text-sm text-muted">{plural(school.students, "student")}</span>
              <ChevronRight aria-hidden className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

/** Super Admin: the second tab, which schools to bring to Praavyo. */
export function SchoolsToApproachPanel() {
  const { answer, error } = useAnswer("/api/admin/independent-students?summary=1");
  const schools = answer?.data?.summary?.schools;
  return (
    <div className="space-y-4">
      <h1>Schools to approach</h1>
      {error && <AlertBanner type="error" message={error} />}
      {!schools && !error && <LoadingState title="Loading schools" message="" />}
      {schools?.length === 0 && <div className="card"><EmptyState icon={School} title="No student has written a school yet" /></div>}
      {schools?.length > 0 && <SchoolsToApproach schools={schools} />}
    </div>
  );
}

/** Super Admin: students who joined without a school. `school`: only those who wrote this one. */
export default function IndependentStudentsPanel({ school = "" }) {
  const top = useRef(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(school ? { school } : {});
  const [page, setPage] = useState(1);
  const asked = Object.entries({ ...filters, q: search.trim() }).filter(([, value]) => value);
  const { answer, error, loading } = useAnswer(`/api/admin/independent-students?${new URLSearchParams([...asked, ["page", page], ["summary", 1]])}`, { wait: search ? 300 : 0 });
  const { items = [], pages, total, summary } = answer?.data || {};
  // The menu's number of new students goes once they are on the screen.
  const { markSurfaceSeen } = useWorkIndicators();
  const isLoaded = Boolean(answer);
  useEffect(() => { if (isLoaded) void markSurfaceSeen("admin.independentStudents"); }, [isLoaded, markSurfaceSeen]);

  const choose = (change) => { setFilters((now) => ({ ...now, ...change })); setPage(1); };
  /** The blocked ones, or writing to read: chosen from their number, undone in one line above them. */
  const only = (change) => {
    setSearch("");
    setFilters(change);
    setPage(1);
    top.current.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const group = filters.status === "BLOCKED" ? "Blocked students" : filters.writing ? "Writing to read" : filters.school;

  return (
    <div ref={top} className="scroll-mt-20 space-y-4">
      <div>
        <h1>Independent Students</h1>
        {summary && <StudentCounts summary={summary} onBlocked={() => only({ status: "BLOCKED" })} onToRead={() => only({ writing: "TO_READ" })} />}
      </div>
      {error && <AlertBanner type="error" message={error} />}
      {(summary?.students > FEW || asked.length > 0) && !group && (
        <ListSearch
          label="Search a name, phone, email or school"
          search={search}
          onSearch={(value) => { setSearch(value); setPage(1); }}
          onClear={() => { setSearch(""); choose({ grade: "" }); }}
          selects={[{ name: "All grades", value: filters.grade || "", onChange: (grade) => choose({ grade }), options: SELF_SIGNUP_GRADES.map((grade) => [grade, grade]) }]}
        />
      )}
      {group && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <strong className="text-ink [overflow-wrap:anywhere]">{group}</strong>
          {filters.school
            ? <Link href="/admin/independent-students" className="btn btn-secondary btn-sm">Show all students</Link>
            : <button type="button" className="btn btn-secondary btn-sm" onClick={() => only({})}>Show all students</button>}
        </p>
      )}
      {!answer && !error && <LoadingState title="Loading students" message="" />}
      {answer && (
        <div aria-busy={loading} className={loading ? "opacity-60" : ""}>
          {items.length === 0
            ? <div className="card"><EmptyState icon={UserRound} title={asked.length ? "No students found" : "No student has joined on their own yet"} /></div>
            : <ul className="list m-0 list-none divide-y divide-line p-0">{items.map((student) => <StudentRow key={student.id} student={student} />)}</ul>}
          <PaginationControls currentPage={page} totalPages={pages} onPageChange={setPage} totalItems={total} start={(page - 1) * PAGE_SIZE + 1} end={Math.min(page * PAGE_SIZE, total)} />
        </div>
      )}
    </div>
  );
}
