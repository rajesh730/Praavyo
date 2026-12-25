"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, UserRound } from "lucide-react";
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
import { plural } from "@/lib/shared/plural";

// As many as one address answers with (lib/admin/trackingQuery.js).
const PAGE_SIZE = 50;
// Fewer students than this are found faster by looking than by searching.
const FEW = 8;

/** "9 students · 4 joined an event", without zeros. The blocked ones open on a tap. */
export function StudentCounts({ summary: { students, joinedEvent, connected, blocked }, onBlocked }) {
  const counts = [
    students > 0 && plural(students, "student"),
    joinedEvent > 0 && `${joinedEvent} joined an event`,
    connected > 0 && `${connected} now in a school`,
  ].filter(Boolean).join("\u00a0· ");
  if (!counts && !blocked) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
      {counts}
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
          <span className="block font-semibold text-ink">{student.name} {student.profilePublic && <span className="badge badge-success">Public profile</span>}</span>
          <span className="block text-sm text-muted">{[student.grade, student.schoolName].filter(Boolean).join("\u00a0· ")}&nbsp;· joined <AppDate value={student.joinedAt} /></span>
        </span>
        <ChevronRight aria-hidden className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

/** The schools students wrote when they joined, the most wanted first. A tap shows its students. */
export function SchoolsToApproach({ schools, onChoose }) {
  const [shown, more] = useShowMore(schools, 5);
  if (!schools.length) return null;
  return (
    <section>
      <h2 className="font-semibold text-ink">Schools to approach</h2>
      <p className="mb-3 mt-0.5 text-sm text-muted">Names as students typed them. Tell a school the number only, never the students&apos; names.</p>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {shown.map((school) => (
          <li key={school.name}>
            <button type="button" onClick={() => onChoose(school.name)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors hover:bg-surface-2">
              <span className="min-w-0 flex-1 font-medium text-ink [overflow-wrap:anywhere]">{school.name} {school.onPraavyo && <span className="badge badge-success">On Praavyo</span>}</span>
              <span className="shrink-0 text-muted">{plural(school.students, "student")}</span>
              <ChevronRight aria-hidden className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

/** Super Admin: students who joined without a school. */
export default function IndependentStudentsPanel() {
  const top = useRef(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const asked = Object.entries({ ...filters, q: search.trim() }).filter(([, value]) => value);
  const { answer, error, loading } = useAnswer(`/api/admin/independent-students?${new URLSearchParams([...asked, ["page", page], ["summary", 1]])}`, { wait: search ? 300 : 0 });
  const { items = [], pages, total, summary } = answer?.data || {};

  const choose = (change) => { setFilters((now) => ({ ...now, ...change })); setPage(1); };
  /** The students of one school, or the blocked ones: chosen from their number, undone in one line above them. */
  const only = (change) => {
    setSearch("");
    setFilters(change);
    setPage(1);
    top.current.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const group = filters.status === "BLOCKED" ? "Blocked students" : filters.school;

  return (
    <div ref={top} className="scroll-mt-20 space-y-4">
      <div>
        <h1>Independent Students</h1>
        {summary && <StudentCounts summary={summary} onBlocked={() => only({ status: "BLOCKED" })} />}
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
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => only({})}>Show all students</button>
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
      {summary && <SchoolsToApproach schools={summary.schools} onChoose={(school) => only({ school })} />}
    </div>
  );
}
