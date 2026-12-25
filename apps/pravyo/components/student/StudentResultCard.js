"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight as FaArrowRight, FileText as FaFileAlt } from "lucide-react";
import { academicYearDisplayLabel } from "@pravyo/core/nepaliDate";

/** The student's newest published result, on Home; it opens the full card under My Result. */
export default function StudentResultCard() {
  const [state, setState] = useState({ reports: null, failed: false });

  useEffect(() => {
    // Ignore a late reply instead of aborting: an abort here surfaced as a
    // runtime error on the student home page.
    let live = true;
    fetch("/api/cas-published", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : Promise.reject(new Error("unavailable"))))
      .then((result) => { if (live) setState({ reports: result.data || [], failed: false }); })
      .catch(() => { if (live) setState({ reports: null, failed: true }); });
    return () => { live = false; };
  }, []);

  return <NewestResult {...state} />;
}

/** `reports` are newest first, CAS and Internal Exam alike; null until they are loaded. */
export function NewestResult({ reports, failed = false }) {
  const latest = reports?.[0];
  const { examTitle, academicYear, student, gpa } = latest?.snapshot || {};
  const year = academicYearDisplayLabel(academicYear?.label, { yearStart: academicYear?.yearStart });
  const gradeAndYear = [student?.grade, year].filter(Boolean).join("\u00a0· ");
  const title = failed ? "Couldn't load your result"
    : !reports ? "Checking for results…"
      : !latest ? "No result published yet"
        : examTitle || gradeAndYear || "Result published";
  const details = [examTitle && gradeAndYear, typeof gpa === "number" && `GPA ${gpa.toFixed(2)}`].filter(Boolean).join("\u00a0· ");

  return (
    <Link
      href={latest ? `/student/learning/cas/${latest._id}` : "/student/learning/cas"}
      className="card flex items-center gap-4 p-5 transition-colors hover:border-brand hover:bg-surface-2"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-brand-soft text-brand">
        <FaFileAlt aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-muted">My Result</span>
        <span className="block text-lg font-semibold text-ink">{title}</span>
        {details && <span className="block text-sm text-muted">{details}</span>}
      </span>
      <FaArrowRight className="shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}
