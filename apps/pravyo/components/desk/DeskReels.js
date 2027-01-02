"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, Lightbulb, Play, Share2 } from "lucide-react";
import DeskSlide from "@/components/desk/DeskSlide";
import FilmScreen from "@/components/desk/FilmScreen";
import { LESSONS_DONE, newSound, questionsOf } from "@/components/desk/useFilm";
import EmptyState from "@/components/shared/EmptyState";
import { filmCover } from "@/lib/client/deskFilm";
import useDeviceList from "@/lib/client/useDeviceList";
import { mixed } from "@/lib/desk/deskPlan";

function ShareButton({ post }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    // Only a lesson has a page of its own.
    const isLesson = post.kind === "lesson";
    const url = window.location.origin + (isLesson ? `/learn/${post.film}` : "");
    const text = isLesson || post.film ? post.title : post.en.replaceAll("*", "");
    try {
      if (navigator.share) { await navigator.share({ title: post.title, text, url }); return; }
      await navigator.clipboard.writeText(isLesson ? url : `${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* Closed without sharing. */ }
  };
  return (
    <button type="button" onClick={share} className={`absolute right-2 grid min-w-14 justify-items-center gap-1 text-xs font-semibold text-white [text-shadow:0_1px_4px_#000] ${post.film ? "bottom-[32%]" : "bottom-3"}`}>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-black/45"><Share2 aria-hidden size={22} /></span>
      <span role="status">{copied ? "Copied" : "Share"}</span>
    </button>
  );
}

/** A film before it plays. */
function Cover({ post, done, onPlay, eager }) {
  return (
    <button type="button" onClick={onPlay} aria-label={`Play: ${post.title}`} className="absolute inset-0 block w-full text-left">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made cover from public/ */}
      <img src={filmCover(post.film)} alt="" loading={eager ? "eager" : "lazy"} className="h-full w-full object-cover" />
      <span aria-hidden className="absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-black/55"><Play size={28} className="translate-x-0.5" /></span>
      {post.kind === "lesson" && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pb-5 pt-16">
          <span className="flex items-center gap-2 text-sm font-semibold text-marigold">{post.column}{done && <span className="flex items-center gap-1 text-white"><CircleCheck aria-hidden size={16} /> Done</span>}</span>
          <span className="block text-xl font-bold leading-snug [overflow-wrap:anywhere]">{post.title}</span>
          <span lang="ne" className="block [overflow-wrap:anywhere]">{post.ne}</span>
        </span>
      )}
    </button>
  );
}

/**
 * Learn: lessons, motivation and posts to reply to, mixed in one feed, one on a
 * screen, the next a swipe up. What this device has not shown yet comes first. After
 * the first tap on a film, films play by themselves. `first`: the film to begin with.
 */
export default function DeskReels({ library, first, canWrite = true }) {
  const [seen, markSeen] = useDeviceList("desk-seen");
  const [done, add] = useDeviceList(LESSONS_DONE);
  const [order] = useState(() => {
    const all = mixed(library);
    const place = (post) => (first && post.film === first ? 0 : seen(post.id) ? 2 : 1);
    return [0, 1, 2].flatMap((wanted) => all.filter((post) => place(post) === wanted));
  });
  const [active, setActive] = useState(0);
  const [audio, setAudio] = useState(undefined); // undefined until the first tap, null where there is no sound
  const list = useRef(null);
  const now = order[active]?.id;
  useEffect(() => { if (now) markSeen(now); }, [now, markSeen]);
  useEffect(() => () => { audio?.close().catch(() => {}); }, [audio]);
  useEffect(() => {
    if (!list.current) return undefined;
    const watch = new IntersectionObserver((all) => all.forEach(({ isIntersecting, target }) => { if (isIntersecting) setActive(Number(target.dataset.place)); }), { root: list.current, threshold: 0.6 });
    for (const one of list.current.children) watch.observe(one);
    return () => watch.disconnect();
  }, []);
  const go = (place) => list.current.children[place]?.scrollIntoView({ block: "nearest", behavior: "smooth" });

  const drawn = (post, place) => {
    if (!post.film) return <DeskSlide post={post} writeHref={canWrite ? `/student/writing/new?desk=${encodeURIComponent(post.id)}` : ""} className="pb-24 pt-[max(1rem,env(safe-area-inset-top))]" />;
    const next = place + 1 < order.length ? ["Next", () => go(place + 1)] : undefined;
    if (audio !== undefined && active === place) return <FilmScreen film={post.film} title={post.title} audio={audio} questions={questionsOf(post.film)} onDone={() => add(post.film)} after={next} />;
    return <Cover post={post} done={done(post.film)} eager={place === 0} onPlay={() => { setActive(place); if (audio === undefined) setAudio(newSound()); }} />;
  };

  if (order.length === 0) return <div className="card"><EmptyState icon={Lightbulb} title="No lessons yet" description="Lessons with video come here." /></div>;
  return (
    <div className="mx-auto w-fit lg:relative">
      <div className="lesson-reels">
        <ul ref={list} aria-label="Learn" className="scrollbar-hidden h-full list-none snap-y snap-mandatory overflow-y-auto overscroll-contain p-0">
          {order.map((post, place) => (
            <li key={post.id} data-place={place} className="relative isolate flex h-full snap-start snap-always flex-col overflow-hidden bg-bar text-white">
              {/* The others wait empty, so that a long feed stays light. */}
              {Math.abs(place - active) < 3 && <>{drawn(post, place)}<ShareButton post={post} /></>}
            </li>
          ))}
        </ul>
      </div>
      {order.length > 1 && (
        <div className="absolute -right-16 top-1/2 hidden -translate-y-1/2 gap-3 lg:grid">
          <button type="button" onClick={() => go(active - 1)} disabled={active === 0} aria-label="Previous" className="btn-icon rounded-full bg-surface shadow-pop"><ChevronUp aria-hidden /></button>
          <button type="button" onClick={() => go(active + 1)} disabled={active === order.length - 1} aria-label="Next" className="btn-icon rounded-full bg-surface shadow-pop"><ChevronDown aria-hidden /></button>
        </div>
      )}
    </div>
  );
}
