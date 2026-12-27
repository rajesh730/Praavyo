"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, Lightbulb, Play, Share2 } from "lucide-react";
import FilmScreen from "@/components/desk/FilmScreen";
import { LESSONS_DONE, newSound, questionsOf } from "@/components/desk/useFilm";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { filmCover } from "@/lib/client/deskFilm";
import useDeviceList from "@/lib/client/useDeviceList";

function ShareButton({ lesson }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/learn/${lesson.film}`;
    try {
      if (navigator.share) { await navigator.share({ title: lesson.title, url }); return; }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* Closed without sharing. */ }
  };
  return (
    <button type="button" onClick={share} className="absolute bottom-[32%] right-2 grid min-w-14 justify-items-center gap-1 text-xs font-semibold text-white [text-shadow:0_1px_4px_#000]">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-black/45"><Share2 aria-hidden size={22} /></span>
      <span role="status">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

/** The lessons, one on a screen: swipe up for the next. After the first tap each plays by itself. `first`: the film to begin with. */
export default function LessonReels({ lessons, first }) {
  const [order] = useState(() => [...lessons].sort((a, b) => (b.film === first) - (a.film === first)));
  const [active, setActive] = useState(0);
  const [audio, setAudio] = useState(undefined); // undefined until the first tap, null where there is no sound
  const [done, add] = useDeviceList(LESSONS_DONE);
  const list = useRef(null);
  useEffect(() => () => { audio?.close().catch(() => {}); }, [audio]);
  useEffect(() => {
    if (!list.current) return undefined;
    const seen = new IntersectionObserver((all) => all.forEach(({ isIntersecting, target }) => { if (isIntersecting) setActive(Number(target.dataset.place)); }), { root: list.current, threshold: 0.6 });
    for (const one of list.current.children) seen.observe(one);
    return () => seen.disconnect();
  }, []);
  const go = (place) => list.current.children[place]?.scrollIntoView({ block: "nearest", behavior: "smooth" });

  if (order.length === 0) return <><PageHeader title="Learn with video" /><div className="card mt-4"><EmptyState icon={Lightbulb} title="No lessons yet" /></div></>;
  return (
    <div className="lesson-reels">
      <h1 className="sr-only">Learn with video</h1>
      <ul ref={list} className="scrollbar-hidden h-full list-none snap-y snap-mandatory overflow-y-auto overscroll-contain p-0">
        {order.map((lesson, place) => {
          const next = place + 1 < order.length;
          return (
            <li key={lesson.id} data-place={place} className="relative isolate h-full snap-start snap-always overflow-hidden bg-black text-white">
              {audio !== undefined && active === place
                ? <FilmScreen film={lesson.film} title={lesson.title} audio={audio} questions={questionsOf(lesson.film)} onDone={() => add(lesson.film)} after={next ? ["Next lesson", () => go(place + 1)] : undefined} />
                : (
                  <button type="button" onClick={() => { setActive(place); if (audio === undefined) setAudio(newSound()); }} aria-label={`Play lesson: ${lesson.title}`} className="absolute inset-0 block w-full text-left">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made cover from public/ */}
                    <img src={filmCover(lesson.film)} alt="" loading={place ? "lazy" : "eager"} className="h-full w-full object-cover" />
                    <span aria-hidden className="absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-black/55"><Play size={28} className="translate-x-0.5" /></span>
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-5 pt-16">
                      <span className="flex items-center gap-2 text-sm font-semibold text-marigold">{lesson.subject}{done(lesson.film) && <span className="flex items-center gap-1 text-white"><CircleCheck aria-hidden size={16} /> Done</span>}</span>
                      <span className="block text-xl font-bold leading-snug [overflow-wrap:anywhere]">{lesson.title}</span>
                      <span lang="ne" className="block [overflow-wrap:anywhere]">{lesson.ne}</span>
                    </span>
                  </button>
                )}
              <ShareButton lesson={lesson} />
            </li>
          );
        })}
      </ul>
      {order.length > 1 && (
        <div className="absolute -right-16 top-1/2 hidden -translate-y-1/2 gap-3 lg:grid">
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous lesson" className="btn-icon rounded-full bg-surface shadow-pop"><ChevronUp aria-hidden /></button>
          <button type="button" onClick={() => go(active + 1)} disabled={active === order.length - 1} aria-label="Next lesson" className="btn-icon rounded-full bg-surface shadow-pop"><ChevronDown aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
