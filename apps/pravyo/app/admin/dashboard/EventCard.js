"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Download, Megaphone, SquarePen, Trash2 } from "lucide-react";
import EventCard from "@/components/events/EventCard";
import { entriesText, eventBadge } from "@/lib/events/eventBadge";
import { getEventDeletionPolicy } from "@/lib/events/eventDeletion";
import { isCompletedEvent, isTerminalEvent } from "@/lib/events/eventListTaxonomy";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { getEventNextActionLabel } from "@pravyo/core/eventWorkflow";

/** The schools that joined, as a file for a spreadsheet. */
function exportSchools(event) {
  const rows = event.participants.map(({ school, contactPerson, contactPhone, expectedStudents, joinedAt, notes }) =>
    [school?.schoolName || "Unknown", contactPerson || "", contactPhone || "", expectedStudents || 0, new Date(joinedAt).toLocaleDateString(), notes || ""]
      .map((value) => `"${value}"`)
      .join(","));
  const link = document.createElement("a");
  link.href = encodeURI(`data:text/csv;charset=utf-8,${["School Name,Contact Person,Phone,Expected Students,Joined Date,Notes", ...rows].join("\n")}`);
  link.download = `${event.title.replace(/[^a-z0-9]/gi, "_")}_participants.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** One Praavyo or organiser event in Super Admin. */
export default function AdminEventCard({ event, onCancel, onPermanentDelete, isDeleting, onEdit, onUpdateStatus }) {
  const router = useRouter();
  const terminal = isTerminalEvent(event);
  const toReview = event.status === "PENDING" && event.ownerType === "ORGANIZER";
  // Rejected: its organiser corrects it and sends it again.
  const sentBack = !terminal && event.status === "REJECTED";
  const running = !terminal && !toReview && !sentBack;
  const policy = getEventDeletionPolicy(event);
  const manage = `/admin/events/${event._id}/manage`;
  const students = Number(event.studentCapacityCount ?? event.studentCount ?? 0) || 0;
  const schools = Number(event.schoolCount ?? event.participants?.length ?? 0) || 0;
  const waiting = Number(event.pendingEntryCount) || 0;
  const next = running ? getEventNextActionLabel(event) : "";
  return (
    <EventCard
      event={event}
      href={toReview ? undefined : `${manage}?tab=registrations`}
      status={toReview ? { label: "Waiting for review", tone: "warning" } : sentBack ? { label: "Sent back", tone: "warning" } : eventBadge(event)}
      details={[gradeRangeText(event.eligibleGrades) || "All grades"]}
      action={
        toReview ? (
          <Link href="/admin/dashboard?tab=approvals" className="btn btn-primary">Review</Link>
        ) : terminal ? (
          <button type="button" onClick={() => onUpdateStatus(event._id, "ACTIVE")} className="btn btn-secondary">Restore event</button>
        ) : (
          <Link href={`${manage}?tab=registrations`} className="btn btn-primary">Manage event</Link>
        )
      }
      options={[
        running && !isCompletedEvent(event) && { label: "Edit", icon: SquarePen, onSelect: () => onEdit(event) },
        running && { label: "Notices", icon: Megaphone, onSelect: () => router.push(`${manage}?tab=notices`) },
        event.participants?.length > 0 && { label: "Download the schools", icon: Download, onSelect: () => exportSchools(event) },
        policy.canCancel && { label: "Cancel event", icon: Ban, onSelect: () => onCancel(event), danger: true, disabled: isDeleting },
        policy.canDelete && { label: "Delete forever", icon: Trash2, onSelect: () => onPermanentDelete(event), danger: true, disabled: isDeleting },
      ]}
      optionsNote={terminal ? policy.deleteBlockedReason : ""}
    >
      {(students > 0 || schools > 0) && (
        <p>
          {entriesText(event, students)} from {schools} {schools === 1 ? "school" : "schools"}
          {waiting > 0 && `, ${waiting} waiting`}
        </p>
      )}
      {next && <p>Next: {next}</p>}
    </EventCard>
  );
}
