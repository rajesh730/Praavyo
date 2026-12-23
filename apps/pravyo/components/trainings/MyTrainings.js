"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { BadgeCheck, Presentation } from "lucide-react";
import AppDate from "@/components/common/AppDate";

const STAGE = {
  REGISTERED: { label: "You are in", badge: "badge-brand" },
  ATTENDED: { label: "Attended", badge: "badge-neutral" },
  ABSENT: { label: "Marked absent", badge: "badge-warning" },
  CERTIFIED: { label: "Certificate ready", badge: "badge-success" },
};

/**
 * The trainings the school registered this student or teacher for, on their
 * home page. Shows nothing until there is one.
 */
export default function MyTrainings() {
  const [trainings, setTrainings] = useState([]);

  useEffect(() => {
    // Ignore a late reply instead of aborting: an abort here surfaced as a
    // runtime error on the student home page.
    let live = true;
    fetch("/api/me/trainings", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((json) => { if (live) setTrainings(json?.data?.trainings || []); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  if (!trainings.length) return null;
  return (
    <section className="card overflow-hidden" aria-labelledby="my-trainings">
      <h2 id="my-trainings" className="p-4 pb-2">My trainings</h2>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {trainings.map((training) => (
          <li key={training.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <Presentation className="shrink-0 text-brand" aria-hidden />
            <div className="min-w-0 flex-1 basis-48">
              <p className="break-words font-semibold text-ink">{training.title}</p>
              <p className="text-sm text-muted">
                By {training.host}
                {training.duration && `, ${training.duration}`}
                {training.trainingDate && <>, <AppDate value={training.trainingDate} /></>}
              </p>
            </div>
            <span className={`badge ${STAGE[training.stage].badge}`}>{STAGE[training.stage].label}</span>
            {training.certificateUrl && (
              // Opens in the dashboard's certificate viewer (DashboardLinkProvider).
              <a href={training.certificateUrl} className="btn btn-secondary btn-sm"><BadgeCheck aria-hidden /> See certificate</a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
