"use client";

import Link from "next/link";
import { ArrowLeftRight, Award, BadgeCheck, Bell, Building2, CalendarDays, CalendarPlus, CalendarX2, Camera, CheckCircle2, ChevronRight, ClipboardCheck, Feather, GraduationCap, Inbox, Megaphone, MessageSquareText, Presentation, School, Settings, UserPlus, UserRound, Users } from "lucide-react";
import { getRoleNavigationLinks, getTabLinks } from "@/components/navigation/appNavigation";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

/** What can be waiting for each role: [indicator, wording, screen, icon]. */
const WAITING = {
  SUPER_ADMIN: [
    ["admin.approvals", ["request to approve", "requests to approve"], "/admin/dashboard?tab=approvals", BadgeCheck],
    ["admin.organizerApplications", ["organisation wants to join", "organisations want to join"], "/admin/talent-organizers", Building2],
    ["admin.events", ["event needs a decision", "events need a decision"], "/admin/dashboard?tab=events", CalendarDays],
    ["admin.feedback", ["feedback message to read", "feedback messages to read"], "/admin/feedback", MessageSquareText],
  ],
  SCHOOL_ADMIN: [
    ["school.parentMessages", ["parent message to answer", "parent messages to answer"], "/school/messages", MessageSquareText],
    ["school.absenceNotes", ["absence note to answer", "absence notes to answer"], "/school/dashboard?tab=absence-notes", CalendarX2],
    ["school.studentMessages", ["reported message to check", "reported messages to check"], "/school/dashboard?tab=student-messages", MessageSquareText],
    ["school.studentTransfers", ["student transfer to decide", "student transfers to decide"], "/school/dashboard?tab=student-transfers", ArrowLeftRight],
    ["school.studentPhotos", ["student photo to approve", "student photos to approve"], "/school/student-photos", Camera],
    ["school.inquiries", ["new inquiry", "new inquiries"], "/school/dashboard?tab=inquiries", Inbox],
    ["school.receivedNotices", ["unread notice", "unread notices"], "/school/dashboard?tab=notices&section=received", Bell],
    ["school.schoolEvents", ["school event needs you", "school events need you"], "/school/dashboard?tab=school-events", CalendarDays],
    ["school.platformEvents", ["platform event needs you", "platform events need you"], "/school/dashboard?tab=platform-events", CalendarDays],
    ["school.magazine", ["piece of student writing to review", "pieces of student writing to review"], "/school/dashboard?tab=magazine", Feather],
  ],
  ORGANIZER: [
    ["organizer.results", ["finished event needs its results", "finished events need their results"], "/organizer/events", Award],
    ["organizer.attendance", ["school's attendance to check", "schools' attendance to check"], "/organizer/trainings", ClipboardCheck],
    ["organizer.acceptedStudents", ["student said yes to you", "students said yes to you"], "/organizer/talent-discovery?tab=invitations", GraduationCap],
    ["organizer.newStudents", ["new student in your events", "new students in your events"], "/organizer/events", Users],
    ["organizer.eventsReturned", ["event sent back by Praavyo", "events sent back by Praavyo"], "/organizer/events", CalendarDays],
    ["organizer.trainingsReturned", ["training sent back by Praavyo", "trainings sent back by Praavyo"], "/organizer/trainings", Presentation],
    ["organizer.opportunitiesReturned", ["opportunity sent back by Praavyo", "opportunities sent back by Praavyo"], "/organizer/talent-discovery?tab=opportunities", Megaphone],
  ],
};

/**
 * Shortcuts each role may get on Home, most useful first. The first four that
 * the phone's bottom bar does not already have are shown, so nothing stands
 * twice on one screen.
 */
const SHORTCUTS = {
  SCHOOL_ADMIN: [
    ["Add student", "/school/register-student", UserPlus],
    ["Messages", "/school/messages", MessageSquareText],
    ["Events", "/school/dashboard?tab=school-events", CalendarDays],
    ["Teachers", "/school/dashboard?tab=teachers", Presentation],
  ],
  TEACHER: [
    ["Events", "/teacher/dashboard?tab=events", CalendarDays],
    ["School Wall", "/teacher/school-wall", School],
    ["My profile", "/teacher/journey", UserRound],
    ["Feedback", "/teacher/feedback", MessageSquareText],
  ],
  ORGANIZER: [
    ["New event", "/organizer/events?new=1", CalendarPlus],
    ["Opportunities", "/organizer/talent-discovery?tab=opportunities", Megaphone],
    ["My profile", "/organizer/profile", Building2],
    ["Settings", "/organizer/settings", Settings],
  ],
};

/** The four shortcuts of this person's Home, as [label, address, icon]. */
export function quickLinks(role) {
  const menu = getRoleNavigationLinks(role);
  const inBar = new Set(getTabLinks(role, menu).map((link) => link.href));
  return (SHORTCUTS[role] || [])
    .filter(([, href]) => !inBar.has(href))
    .slice(0, 4);
}

/** The top of a role's home: its shortcuts, then what is waiting. A student has no home, but the Wall. */
export default function TodayPanel({ role, className = "" }) {
  const waiting = WAITING[role] || [];
  const quick = quickLinks(role);
  const { getCount, loaded, error, loadIndicators } = useWorkIndicators({ enabled: waiting.length > 0 });
  const rows = waiting.map(([key, words, href, icon]) => ({ key, words, href, Icon: icon, count: getCount(key) })).filter((row) => row.count > 0);

  return (
    <div className={`space-y-5 ${className}`}>
      {quick.length > 0 && (
        <nav className="quick-grid" aria-label="Shortcuts">
          {quick.map(([label, href, Icon]) => (
            <Link key={href} href={href} className="quick">
              <span className="quick-icon"><Icon aria-hidden="true" /></span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      )}

      {waiting.length > 0 && (
        <section aria-labelledby="today-waiting">
          <h2 id="today-waiting" className="mb-2">Waiting for you</h2>
          <div className="list" aria-busy={!loaded && !error}>
            {rows.map(({ key, words, href, Icon, count }) => (
              <Link key={key} href={href} className="list-row">
                <Icon aria-hidden="true" />
                <span className="min-w-0 flex-1"><strong className="tabular-nums">{count}</strong> {words[count === 1 ? 0 : 1]}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            ))}
            {loaded && rows.length === 0 && (
              <p className="list-row text-muted"><CheckCircle2 aria-hidden="true" className="!text-success" /> Nothing is waiting for you.</p>
            )}
            {!loaded && !error && <div className="p-4" role="status" aria-label="Checking what is waiting"><div className="skeleton h-5 w-2/3" /></div>}
            {!loaded && error && (
              <div className="list-row">
                <span className="min-w-0 flex-1 text-muted">Could not check what is waiting.</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadIndicators()}>Try again</button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
