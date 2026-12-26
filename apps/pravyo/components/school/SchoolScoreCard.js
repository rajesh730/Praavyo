"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Globe } from "lucide-react";
import { sendJson } from "@/lib/client/sendJson";

const STEPS = 3;

function Bar({ share, className = "h-2" }) {
  return <span className={`block overflow-hidden rounded-full bg-surface-2 ${className}`}><span className="block h-full rounded-full bg-marigold" style={{ width: `${Math.round(share * 100)}%` }} /></span>;
}

/** The school's own points, and the few things that bring most. */
export function ScoreCard({ score: { points, parts, steps, isPublic } }) {
  return (
    <section aria-labelledby="school-points" className="card overflow-hidden">
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="school-points">Your school&apos;s points</h2>
          <p className="shrink-0 text-muted"><strong className="text-2xl tabular-nums text-ink">{points}</strong> of 100</p>
        </div>
        <Bar share={points / 100} className="mt-2 h-2.5" />
        <p className="mt-2 text-sm text-muted">Schools with more points stand nearer the front of Praavyo&apos;s home page.</p>
      </div>
      <ul className="m-0 list-none divide-y divide-line border-t border-line p-0">
        {!isPublic && (
          <li><Link href="/school/dashboard?tab=showcase" className="list-row"><Globe aria-hidden /><span className="min-w-0 flex-1 font-semibold">Publish your public page to be on the home page</span><ChevronRight aria-hidden /></Link></li>
        )}
        {steps.slice(0, STEPS).map(({ label, href, gain }) => (
          <li key={label}>
            <Link href={href} className="list-row">
              <span className="min-w-0 flex-1">{label}</span>
              <span className="badge badge-success shrink-0 tabular-nums">+{gain}</span>
              <ChevronRight aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <details className="border-t border-line">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-brand-strong">Where the points come from</summary>
        <ul className="m-0 list-none space-y-3 px-4 pb-4 pt-1">
          {parts.map(({ key, label, points: got, most }) => (
            <li key={key} className="text-sm">
              <span className="mb-1 flex justify-between gap-3"><span className="text-ink">{label}</span><span className="tabular-nums text-muted">{got} of {most}</span></span>
              <Bar share={got / most} />
            </li>
          ))}
        </ul>
        <p className="px-4 pb-4 text-sm text-muted">New work counts most and slowly fades. Marks and the number of students are never counted.</p>
      </details>
    </section>
  );
}

/** On the school's Home. An extra: when it cannot be loaded, Home stands without it. */
export default function SchoolScoreCard() {
  const [score, setScore] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    sendJson("GET", "/api/school/score").then((reply) => setScore(reply.data), () => setFailed(true));
  }, []);
  if (failed) return null;
  if (!score) return <div className="skeleton h-56 rounded-card" role="status" aria-label="Loading" />;
  return <ScoreCard score={score} />;
}
