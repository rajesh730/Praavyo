"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Feather, LockKeyhole, Search } from "lucide-react";
import FollowButton, { StudentsToFollow } from "@/components/chat/FollowButton";
import PersonPhoto from "@/components/profile/PersonPhoto";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import useAnswer from "@/lib/client/useAnswer";

export function Found({ title, rows }) {
  if (!rows.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="mb-2">{title}</h2>
      <div className="list">
        {rows.map(({ id, href, mark, name, about, follow, canWrite }) => (follow ? (
          <div key={id} className="list-row">
            <Link href={href} className="flex min-w-0 flex-1 items-center gap-3">
              {mark}
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block font-semibold text-ink">{name}</span>{about && <span className="block text-sm text-muted">{about}</span>}</span>
            </Link>
            <FollowButton person={id} name={name} start={follow} canWrite={canWrite} />
          </div>
        ) : (
          <Link key={id} href={href} className="list-row">
            {mark}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]"><span className="block font-semibold text-ink">{name}</span>{about && <span className="block text-sm text-muted">{about}</span>}</span>
            <ChevronRight aria-hidden />
          </Link>
        )))}
      </div>
    </section>
  );
}

/** One box for students and writing. `alone`: without a school, where students can follow each other. */
export default function StudentSearch({ start = "", alone = false }) {
  const [words, setWords] = useState(start);
  const q = words.trim();
  const { answer, error, loading } = useAnswer(`/api/student/search?q=${encodeURIComponent(q)}`, { wait: 300 });
  const { students = [], writings = [], closed = false } = answer?.data || {};
  const asked = q.length > 1;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="sr-only">Search</h1>
      <label className="relative block">
        <span className="sr-only">Search by name, ID, grade or writing</span>
        <Search aria-hidden size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" className="input w-full !pl-11" autoFocus maxLength={60} placeholder="Name, ID or writing" value={words} onChange={(event) => setWords(event.target.value)} />
      </label>
      {error && <AlertBanner type="error" message={error} />}
      <div className={`space-y-5 ${loading ? "opacity-60" : ""}`} aria-busy={loading} aria-live="polite">
        {!asked && alone && <StudentsToFollow className="list" />}
        {asked && <Found title="Students" rows={students.map((row) => ({ id: row.id, href: `/people/${row.id}`, follow: row.follow, canWrite: row.canWrite, name: row.name, about: row.me ? "This is you" : [row.grade, row.school, row.profileId].filter(Boolean).join("\u00a0· "), mark: <PersonPhoto name={row.name} url={row.photoUrl} size={40} /> }))} />}
        {asked && <Found title="Writing" rows={writings.map((row) => ({ id: row.id, href: `/student/school-wall/${row.id}`, name: row.title, about: row.writer, mark: <Feather aria-hidden size={20} className="shrink-0 text-body" /> }))} />}
        {asked && !loading && !error && !students.length && !writings.length && (closed
          ? <EmptyState icon={LockKeyhole} title="This profile is closed" description="The ID is right, but only this student sees the profile. Ask your friend to open it." />
          : <EmptyState icon={Search} title="Nothing found" description="Check the spelling or the ID. Closed profiles are not shown." />)}
      </div>
    </div>
  );
}
