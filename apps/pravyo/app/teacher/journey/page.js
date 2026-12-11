"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { GraduationCap, School } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import ChangePasswordCard from "@/components/teacher/workspace/ChangePasswordCard";
import TeacherCertificates from "@/components/teacher/workspace/TeacherCertificates";
import TeacherDetailsCard from "@/components/teacher/workspace/TeacherDetailsCard";
import TeacherPublicProfileCard from "@/components/teacher/workspace/TeacherPublicProfileCard";
import TeacherRecordShareCard from "@/components/teacher/workspace/TeacherRecordShareCard";
import MyPortfolio from "@/components/portfolio/MyPortfolio";
import { CardHeading } from "@/components/teacher/workspace/ui";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/nepaliDate";

const STATUS = {
  ACTIVE: { label: "Teaching now", className: "badge badge-success text-xs" },
  INACTIVE: { label: "On hold", className: "badge badge-warning text-xs" },
  LEFT: { label: "Left", className: "badge badge-neutral text-xs" },
};

async function fetchJourney() {
  const response = await fetch("/api/teacher/journey", { cache: "no-store" });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Your journey could not be loaded.");
  return payload.data;
}

/**
 * My Journey for teachers: their own record across every school they taught
 * at, their training certificates and their profile. It needs no current
 * school, so it is also the whole app for a teacher who left every school
 * (lifelong mode, see proxy.js): what they earned stays theirs.
 */
export default function TeacherJourneyPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { calendar } = useCalendarPreference();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const lifelong = Boolean(session?.user?.lifelong);

  const load = useCallback(
    () =>
      fetchJourney()
        .then((next) => {
          setData(next);
          setError("");
        })
        .catch((reason) => setError(reason.message)),
    []
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return undefined;
    }
    if (status !== "authenticated") return undefined;
    let live = true;
    fetchJourney()
      .then((next) => live && setData(next))
      .catch((reason) => live && setError(reason.message));
    return () => {
      live = false;
    };
  }, [status, router]);

  const period = (entry) => {
    const start = formatMonthYear(entry.joinedAt, calendar);
    const end = entry.leftAt ? formatMonthYear(entry.leftAt, calendar) : entry.status === "LEFT" ? "" : "now";
    if (start && end) return `${start} – ${end}`;
    return start || end;
  };

  let body;
  if (error) {
    body = (
      <div className="space-y-3">
        <AlertBanner type="error" title="Journey unavailable" message={error} />
        <button type="button" onClick={load} className="btn btn-secondary btn-sm">Try again</button>
      </div>
    );
  } else if (!data) {
    body = <LoadingState title="Opening your journey" message="Loading your schools and certificates." />;
  } else {
    body = (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="space-y-4">
          <TeacherDetailsCard teacher={data.teacher} onSaved={load} />
          <TeacherPublicProfileCard teacher={data.teacher} onSaved={load} />
          <TeacherRecordShareCard schools={data.schools} />
          <ChangePasswordCard
            note={lifelong ? "Keep your password safe: it is how you reach your record from now on." : undefined}
          />
        </div>

        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="border-b border-line-strong p-4">
              <CardHeading icon={School} title="Schools" description="Every school you taught at on Praavyo, and what you taught there." />
            </div>
            {data.schools.length === 0 ? (
              <p className="m-4 rounded-card border border-dashed border-line-strong p-4 text-sm font-semibold text-muted">
                No school has added you yet.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {data.schools.map((entry) => {
                  const badge = STATUS[entry.status] || STATUS.LEFT;
                  const when = period(entry);
                  return (
                    <li key={entry.id} className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">{entry.schoolName}</p>
                          <p className="text-sm text-muted">
                            {[entry.designation || "Teacher", when].filter(Boolean).join(" · ")}
                          </p>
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
                              {role.type === "CLASS_TEACHER"
                                ? `Class teacher · ${role.grade}`
                                : [role.grade, role.subject].filter(Boolean).join(" · ")}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <TeacherCertificates emptyMessage="Praavyo trainings you complete through any school appear here, and stay yours." />

          <MyPortfolio role="TEACHER" />
        </div>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div>
        <PageHeader
          icon={GraduationCap}
          eyebrow="Teacher"
          title="My Journey"
          description="Your own record across every school: where you taught, what you taught and the certificates you earned."
        />
        {lifelong && (
          <AlertBanner
            type="info"
            className="mb-4"
            title="You are not working at a school on Praavyo right now."
            message="Your record stays yours: your schools, your certificates and your profile. When a school adds you again, your workspace opens as before."
          />
        )}
        {body}
      </div>
    </DashboardLayout>
  );
}
