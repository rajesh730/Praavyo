"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const EVERY = 6000;

/**
 * Writing of the featured schools, one piece at a time. It turns by itself
 * until the visitor touches it. `stories`: { id, href, title, content, writer, schoolName }.
 */
export default function HomepageHeroCarousel({ stories }) {
  const [at, setAt] = useState(0);
  const [turning, setTurning] = useState(true);
  const count = stories.length;

  useEffect(() => {
    if (!turning || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => setAt((now) => (now + 1) % count), EVERY);
    return () => window.clearInterval(timer);
  }, [turning, count]);

  if (count === 0) return null;
  const stop = () => setTurning(false);
  const goTo = (next) => { stop(); setAt((next + count) % count); };
  const arrow = "btn-icon border-white/50 text-white hover:bg-white/10 max-sm:hidden";

  return (
    <section aria-label="Featured writing" onPointerEnter={stop} onFocus={stop} className="surface-brand rounded-card p-5 shadow-card md:p-7">
      <p className="text-sm font-medium">Featured writing</p>
      {/* All stories lie on one another, so the card keeps its height when it turns. */}
      <div className="mt-2 grid">
        {stories.map((story, index) => (
          <div key={story.id} aria-hidden={index !== at || undefined} className={`flex min-w-0 flex-col items-start [grid-area:1/1] ${index === at ? "" : "invisible"}`}>
            <h2 className="line-clamp-2 text-xl leading-snug md:text-3xl md:leading-tight">{story.title}</h2>
            <p className="mt-2 text-sm font-medium">{story.writer}&nbsp;· {story.schoolName}</p>
            {story.content && <p className="mt-3 line-clamp-3 max-w-2xl text-sm leading-6 md:text-base md:leading-7">{story.content}</p>}
            <Link href={story.href} className="btn btn-secondary mt-4">Read story</Link>
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="mt-3 flex items-center justify-between">
          <div className="-ml-3 flex">
            {stories.map((story, index) => (
              <button key={story.id} type="button" aria-label={`Story ${index + 1}`} aria-current={index === at || undefined} onClick={() => goTo(index)} className="grid h-10 w-10 place-items-center">
                <span className={`h-2.5 rounded-full bg-white transition-all ${index === at ? "w-7" : "w-2.5 opacity-50"}`} />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous story" onClick={() => goTo(at - 1)} className={arrow}><ChevronLeft aria-hidden /></button>
            <button type="button" aria-label="Next story" onClick={() => goTo(at + 1)} className={arrow}><ChevronRight aria-hidden /></button>
          </div>
        </div>
      )}
    </section>
  );
}
