"use client";

import Link from "next/link";
import { ArrowLeftRight, Award, BadgeCheck, Bell, BookOpen, Building2, CalendarDays, Camera, CheckCircle2, ChevronRight, ClipboardCheck, Feather, GraduationCap, Inbox, Megaphone, MessageSquareText, Presentation, School, Search, Settings, UserPlus, Users } from "lucide-react";
import { isOpenWithoutSchool } from "@/lib/navigation/studentAreas";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

/** What can be waiting for each role: [indicator, wording, screen, icon]. */
const WAITING = {
  SUPER_ADMIN: [
    ["admin.approvals", ["request to approve", "requests to approve"], "/admin/dashboard?tab=approvals", BadgeCheck],
    ["admin.organizerApplications", ["organisation wants to join", "organisations want to join"], "/admin/talent-organizers", Building2],
    ["admin.events", ["event needs a decision", "events need a decision"], "/admin/dashboard?tab=events", CalendarDays],
    ["admin.studentPhotos", ["student photo to approve", "student photos to approve"], "/admin/independent-students?tab=photos", Camera],
    ["admin.feedback", ["feedback message to read", "feedback messages to read"], "/admin/feedback", MessageSquareText],
    ["admin.spotlight", ["spotlight request", "spotlight requests"], "/admin/dashboard?tab=spotlight", School],
  ],
  SCHOOL_ADMIN: [
    ["school.parentMessages", ["parent message to answer", "parent messages to answer"], "/school/messages", MessageSquareText],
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
    ["organizer.acceptedStudents", ["student said yes to you", "students said yes to you"], "/organizer/talent-discovery", GraduationCap],
    ["organizer.newStudents", ["new student in your events", "new students in your events"], "/organizer/events", Users],
    ["organizer.eventsReturned", ["event sent back by Praavyo", "events sent back by Praavyo"], "/organizer/events", CalendarDays],
    ["organizer.trainingsReturned", ["training sent back by Praavyo", "trainings sent back by Praavyo"], "/organizer/trainings", Presentation],
    ["organizer.opportunitiesReturned", ["opportunity sent back by Praavyo", "opportunities sent back by Praavyo"], "/organizer/talent-discovery?view=opportunities", Megaphone],
  ],
  STUDENT: [
    ["student.notices", ["new notice", "new notices"], "/student/notices", Bell],
    ["student.events", ["event for you", "events for you"], "/student/events", CalendarDays],
    ["student.schoolWall", ["new post on the School Wall", "new posts on the School Wall"], "/student/school-wall", School],
    ["student.schoolMagazine", ["new magazine", "new magazines"], "/student/magazine", BookOpen],
  ],
};

const QUICK = {
  SCHOOL_ADMIN: [
    ["Add student", "/school/register-student", UserPlus],
    ["Enter marks", "/school/exams", ClipboardCheck],
    ["Send notice", "/school/dashboard?tab=notices", Megaphone],
    ["Messages", "/school/messages", MessageSquareText],
  ],
  TEACHER: [
    ["Enter marks", "/teacher/dashboard?tab=exams", ClipboardCheck],
    ["My students", "/teacher/dashboard?tab=students", Users],
    ["Events", "/teacher/dashboard?tab=events", CalendarDays],
    ["School Wall", "/teacher/school-wall", School],
  ],
  ORGANIZER: [
    ["New event", "/organizer/events?new=1", CalendarDays],
    ["Trainings", "/organizer/trainings", Presentation],
    ["Find talent", "/organizer/talent-discovery", Search],
    ["My profile", "/organizer/profile", Building2],
  ],
  STUDENT: [
    ["My result", "/student/learning/cas", GraduationCap],
    ["Write", "/student/writing", Feather],
    ["Events", "/student/events", CalendarDays],
    ["My profile", "/student/journey", Award],
  ],
};

/**
 * The top of a role's home: its few main actions, then what is waiting.
 * `hasSchool={false}`: a student with no school sees nothing that needs one.
 */
export default function TodayPanel({ role, hasSchool = true, className = "" }) {
  const waiting = hasSchool ? WAITING[role] || [] : [];
  const quick = hasSchool
    ? QUICK[role] || []
    : [...(QUICK[role] || []).filter(([, href]) => isOpenWithoutSchool(href)), ["Settings", "/student/account", Settings]];
  const { getCount, loaded, error, loadIndicators } = useWorkIndicators({ enabled: waiting.length > 0 });
  const rows = waiting.map(([key, words, href, icon]) => ({ key, words, href, Icon: icon, count: getCount(key) })).filter((row) => row.count > 0);

  return (
    <div className={`space-y-5 ${className}`}>
      {quick.length > 0 && (
        <nav className="quick-grid" aria-label="Quick actions">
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
