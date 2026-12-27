"use client";

import { useEffect } from "react";
import { ChevronDown, Phone, Users } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import useShowMore from "@pravyo/ui/showMore";
import { organizerSaw } from "@/lib/client/organizerSeen";
import { joinedBySchool } from "@/lib/events/joinedBySchool";

const Call = ({ phone }) => (
  <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-brand-strong underline"><Phone aria-hidden size={14} />{phone}</a>
);

/** Students as short rows: the name, then the team and the grade. */
function StudentRows({ students }) {
  const [shown, more] = useShowMore(students);
  return (
    <>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {shown.map((student) => (
          <li key={student.id} className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-2.5 text-sm">
            <span className="font-medium text-ink">{student.name}</span>
            <span className="text-muted">{[student.team, student.grade].filter(Boolean).join(", ")}</span>
            {student.parentPhone && <span className="w-full text-muted">Parent <Call phone={student.parentPhone} /></span>}
          </li>
        ))}
      </ul>
      {more && <div className="px-3 pb-3">{more}</div>}
    </>
  );
}

/** The students one school has in an event, only to read. `note`: why the list cannot change here. */
export function JoinedStudents({ entries, over = false, note = "" }) {
  const students = joinedBySchool(entries).flatMap((group) => group.students);
  if (!students.length) return <EmptyState icon={Users} title={over ? "Nobody joined" : "Nobody has joined yet"} description={note} />;
  return (
    <div className="space-y-3">
      {note && <p className="text-sm text-muted">{note}</p>}
      <div className="rounded-card border border-line"><StudentRows students={students} /></div>
    </div>
  );
}

/** Every student in the event, school by school, with the school to call. */
export default function WhoJoined({ eventId, entries, isOrganizer = false }) {
  useEffect(() => {
    if (isOrganizer) organizerSaw(["EVENT_ENTRIES_JOINED", "EVENT_ENTRIES_LEFT"], String(eventId));
  }, [eventId, isOrganizer]);
  const groups = joinedBySchool(entries);
  if (!groups.length) return <EmptyState icon={Users} title="Nobody has joined yet" />;

  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <details key={group.id} open={groups.length <= 3} className="group rounded-card border border-line">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 p-3 font-semibold text-ink">
            <span className="min-w-0 flex-1 break-words">{group.name}</span>
            <span className="badge badge-neutral">{group.students.length}</span>
            <ChevronDown aria-hidden size={18} className="shrink-0 text-subtle transition-transform group-open:rotate-180" />
          </summary>
          {group.phone && <p className="px-3 pb-2 text-sm text-muted">{group.contactName} <Call phone={group.phone} /></p>}
          {isOrganizer && group.id === "none" && group.students.some((student) => !student.parentPhone) && (
            <p className="px-3 pb-2 text-sm text-muted">No parent&apos;s number? Write to <a href="mailto:info@praavyo.com" className="font-semibold text-brand-strong underline">info@praavyo.com</a>.</p>
          )}
          <div className="border-t border-line"><StudentRows students={group.students} /></div>
        </details>
      ))}
    </div>
  );
}
