"use client";

import { useEffect } from "react";
import { ChevronDown, Phone, Users } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import { organizerSaw } from "@/lib/client/organizerSeen";
import { joinedBySchool } from "@/lib/events/joinedBySchool";

const Call = ({ phone }) => (
  <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-brand-strong underline"><Phone aria-hidden size={14} />{phone}</a>
);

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
          <ul className="m-0 list-none divide-y divide-line border-t border-line p-0">
            {group.students.map((student) => (
              <li key={student.id} className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-2 text-sm">
                <span className="font-medium text-ink">{student.name}</span>
                <span className="text-muted">{[student.team, student.grade].filter(Boolean).join(", ")}</span>
                {student.parentPhone && <span className="w-full text-muted">Parent <Call phone={student.parentPhone} /></span>}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
