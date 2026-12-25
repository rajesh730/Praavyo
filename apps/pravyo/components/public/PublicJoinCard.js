"use client";

import Link from "next/link";
import useIsFramed from "@/lib/client/useIsFramed";

/** Where to start taking part. Someone who reads this inside their own account is already in. */
export default function PublicJoinCard({ title, text, studentsCanJoin = false }) {
  if (useIsFramed()) return null;
  return (
    <section className="card flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
      <div>
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
      <div className="flex flex-wrap gap-2 md:shrink-0">
        <Link href="/register/school" className="btn btn-primary">Register your school</Link>
        {studentsCanJoin && <Link href="/student/register" className="btn btn-secondary">Join as a student</Link>}
        <Link href="/login" className="btn btn-secondary">Sign in</Link>
      </div>
    </section>
  );
}
