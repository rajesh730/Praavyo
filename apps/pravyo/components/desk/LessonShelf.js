"use client";

import { useState } from "react";
import { CircleCheck, Lightbulb, Play } from "lucide-react";
import ListTabs from "@pravyo/ui/listTabs";
import useFilm, { LESSONS_DONE } from "@/components/desk/useFilm";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { filmCover } from "@/lib/client/deskFilm";
import useDeviceList from "@/lib/client/useDeviceList";

/** Every lesson, by subject. One tap plays it, and it asks its questions on the way. */
export default function LessonShelf({ lessons }) {
  const [subject, setSubject] = useState("ALL");
  const [start, player] = useFilm();
  const [done] = useDeviceList(LESSONS_DONE);
  const subjects = [...new Set(lessons.map((lesson) => lesson.subject))].sort();
  const shown = lessons.filter((lesson) => subject === "ALL" || lesson.subject === subject);
  return (
    <div className="space-y-4">
      <PageHeader title="Learn with video" />
      <ListTabs label="Subjects" active={subject} onChange={setSubject} tabs={[{ key: "ALL", label: "All", count: lessons.length }, ...subjects.map((key) => ({ key, label: key, count: lessons.filter((lesson) => lesson.subject === key).length }))]} />
      {lessons.length === 0 && <div className="card"><EmptyState icon={Lightbulb} title="No lessons yet" /></div>}
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((lesson) => (
          <li key={lesson.id} className="min-w-0">
            <button type="button" onClick={() => start(lesson)} className="card flex h-full w-full flex-col overflow-hidden p-0 text-left">
              <span className="relative block aspect-[4/5] w-full bg-bar">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made cover from public/ */}
                <img src={filmCover(lesson.film)} alt="" loading="lazy" className="h-full w-full object-cover" />
                <span aria-hidden className="absolute inset-0 m-auto grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white"><Play size={22} className="translate-x-0.5" /></span>
              </span>
              <span className="block p-3">
                <span className="flex items-center justify-between gap-2 text-xs font-semibold text-muted">{lesson.subject}{done(lesson.film) && <span className="flex items-center gap-1 text-success"><CircleCheck aria-hidden size={14} /> Done</span>}</span>
                <span className="mt-0.5 block font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{lesson.title}</span>
                <span lang="ne" className="mt-0.5 block text-sm text-muted [overflow-wrap:anywhere]">{lesson.ne}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {player}
    </div>
  );
}
