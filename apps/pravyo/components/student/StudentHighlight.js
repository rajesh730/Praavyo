"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, CalendarDays, ChevronRight, Trophy } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import StudentStarInvite from "@/components/student/StudentStarInvite";
import { readJson } from "@/lib/client/readJson";
import { formatPlacement } from "@/lib/shared/displayFormat";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

const PODIUM = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];
const NEW_FOR_DAYS = 30;
const daysFrom = (value, now) => (new Date(value).getTime() - now) / 86400000;

/** The student's next event: joined, not cancelled, today or later. */
export function nextEvent(events, now) {
  return (events || [])
    .filter((event) => ["APPROVED", "ENROLLED"].includes(event.participationStatus) && event.lifecycleStatus !== "CANCELLED" && daysFrom(event.date, now) > -1)
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0] || null;
}

const read = (url) =>
  fetch(url, { cache: "no-store" }).then((response) => (response.ok ? readJson(response) : null)).catch(() => null);

/** Home: the newest certificate, the next event, and how to get onto the home page (`canWrite`: not after leaving school). */
export default function StudentHighlight({ canWrite = false }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all([read("/api/student/activity-summary"), read("/api/events/hub/available")]).then(([activity, hub]) => {
      if (!live) return;
      const now = Date.now();
      const certificate = activity?.data?.achievements?.find((row) => row.certificateUrl) || null;
      setData({
        certificate,
        isNew: Boolean(certificate?.certificateIssuedAt) && daysFrom(certificate.certificateIssuedAt, now) > -NEW_FOR_DAYS,
        event: nextEvent(hub?.events, now),
        student: activity?.data?.student || null,
        profilePublic: Boolean(activity?.data?.publicProfileAvailable),
      });
    });
    return () => { live = false; };
  }, []);

  const invited = canWrite && Boolean(data?.student);
  if (!data || (!data.certificate && !data.event && !invited)) return null;
  const { certificate, event, isNew } = data;
  const won = PODIUM.includes(String(certificate?.placement || "").toUpperCase());
  const Medal = won ? Trophy : Award;

  return (
    <div className="space-y-4">
      {certificate && (
        <section className="card flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-left">
          <span className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${won ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand-strong"}`}><Medal aria-hidden size={30} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-muted">{isNew ? "Congratulations!" : "Newest certificate"}</p>
            <h2 className="[overflow-wrap:anywhere]">{formatPlacement(certificate.placement || "PARTICIPANT")}, {certificate.event?.title || certificate.title}</h2>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <a href={certificate.certificateUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">View certificate</a>
            <Link href={`${PROFILE_PATH}/certificates`} className="btn btn-secondary btn-sm">See all</Link>
          </div>
        </section>
      )}
      {event && (
        <Link href={`/student/events/${event._id}`} className="card flex items-center gap-4 p-5 transition-colors hover:border-brand-line hover:bg-surface-2">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong"><CalendarDays aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-muted">Next event, <AppDate value={event.date} /></span>
            <span className="block text-lg font-semibold text-ink [overflow-wrap:anywhere]">{event.title}</span>
          </span>
          <ChevronRight aria-hidden className="shrink-0 text-muted" />
        </Link>
      )}
      {invited && <StudentStarInvite independent={data.student.independent} profilePublic={data.profilePublic} />}
    </div>
  );
}
