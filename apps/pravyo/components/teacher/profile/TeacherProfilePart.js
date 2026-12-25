"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Repeat } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import TeacherDetailsCard from "@/components/teacher/workspace/TeacherDetailsCard";
import TeacherPublicProfileCard from "@/components/teacher/workspace/TeacherPublicProfileCard";
import TeacherRecordShareCard from "@/components/teacher/workspace/TeacherRecordShareCard";
import useTeacherJourney from "@/components/teacher/profile/useTeacherJourney";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/shared/nepaliDate";

const STATUS = {
  ACTIVE: { label: "Teaching now", className: "badge badge-success text-xs" },
  INACTIVE: { label: "On hold", className: "badge badge-warning text-xs" },
  LEFT: { label: "Left", className: "badge badge-neutral text-xs" },
};

/** The parts of My Profile and Settings drawn from the teacher's own record. */
export default function TeacherProfilePart({ part }) {
  const { data: session } = useSession();
  const { data, error, reload } = useTeacherJourney();
  if (error) {
    return (
      <div className="space-y-3">
        <AlertBanner type="error" message={error} />
        <button type="button" onClick={reload} className="btn btn-secondary btn-sm">Try again</button>
      </div>
    );
  }
  if (!data) return <LoadingState title="Loading" />;
  if (part === "manage") return <TeacherPublicProfileCard teacher={data.teacher} onSaved={reload} />;
  if (part === "share") return <TeacherRecordShareCard schools={data.schools} />;
  if (part === "personal") {
    return (
      <TeacherDetailsCard
        teacher={data.teacher}
        note={session?.user?.lifelong ? undefined : "Your username, designation and roles are set by your school office."}
        onSaved={reload}
      />
    );
  }
  const canSwitch = data.schools.filter((entry) => entry.status === "ACTIVE").length > 1;
  return (
    <div className="space-y-4">
      <TeacherSchools schools={data.schools} />
      {canSwitch && <Link href="/teacher/select-school" className="btn btn-secondary inline-flex items-center gap-1.5"><Repeat aria-hidden size={16} /> Switch school</Link>}
    </div>
  );
}

/** Every school the teacher worked at, and what they taught there. */
export function TeacherSchools({ schools }) {
  const { calendar } = useCalendarPreference();
  const period = (entry) => {
    const start = formatMonthYear(entry.joinedAt, calendar);
    const end = entry.leftAt ? formatMonthYear(entry.leftAt, calendar) : entry.status === "LEFT" ? "" : "now";
    return start && end ? `${start} – ${end}` : start || end;
  };
  if (!schools.length) return <p className="card p-4 text-sm text-muted">No school has added you yet.</p>;
  return (
    <ul className="card divide-y divide-line overflow-hidden">
      {schools.map((entry) => {
        const badge = STATUS[entry.status] || STATUS.LEFT;
        return (
          <li key={entry.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{entry.schoolName}</p>
                <p className="text-sm text-muted">{[entry.designation || "Teacher", period(entry)].filter(Boolean).join("\u00a0· ")}</p>
              </div>
              <span className={badge.className}>{badge.label}</span>
            </div>
            {entry.roles.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {entry.roles.map((role, index) => (
                  <span
                    key={`${role.grade}-${role.type}-${role.subject}-${index}`}
                    className={role.type === "CLASS_TEACHER" ? "badge badge-brand text-xs" : "badge badge-neutral text-xs"}
                  >
                    {role.type === "CLASS_TEACHER" ? `Class teacher\u00a0· ${role.grade}` : [role.grade, role.subject].filter(Boolean).join("\u00a0· ")}
                  </span>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
