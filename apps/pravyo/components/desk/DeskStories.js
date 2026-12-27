"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import DeskItem from "@/components/desk/DeskItem";
import DeskPicture from "@/components/desk/DeskPicture";

const SIDE = "btn-icon shrink-0 rounded-full bg-white/15 text-white hover:bg-white/30 max-sm:hidden";
/** A finger that moved this far to the side meant to swipe. */
const SWIPE = 45;

/** Praavyo Desk over the whole screen, one at a time. Swipe, tap a side or use the arrow keys. */
export default function DeskStories({ posts, first, hrefOf, onSeen, onClose }) {
  const [at, setAt] = useState(first);
  const post = posts[at];
  const finger = useRef(null);
  const close = useRef(null);

  const go = (step) => {
    if (at + step >= posts.length) onClose();
    else setAt(Math.max(0, at + step));
  };
  useEffect(() => { onSeen(post.id); }, [onSeen, post.id]);
  useEffect(() => {
    const page = document.documentElement;
    const scroll = page.style.overflow;
    page.style.overflow = "hidden";
    close.current?.focus();
    return () => { page.style.overflow = scroll; };
  }, []);
  useEffect(() => {
    const onKey = ({ key }) => {
      if (key === "Escape") onClose();
      if (key === "ArrowRight") go(1);
      if (key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // A film opened from here lies over it, and its taps are its own.
  const isHere = (event) => event.currentTarget.contains(event.target);
  const onTap = (event) => {
    if (!isHere(event) || event.target.closest("a, button")) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    go(event.clientX - left < width * 0.35 ? -1 : 1);
  };
  const onTouchEnd = (event) => {
    const from = finger.current;
    finger.current = null;
    if (!from || !isHere(event)) return;
    const { clientX, clientY } = event.changedTouches[0];
    const [x, y] = [clientX - from.clientX, clientY - from.clientY];
    if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.5) go(x < 0 ? 1 : -1);
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Praavyo Desk" className="fixed inset-0 z-[90] bg-black">
      <div className="flex h-full items-center justify-center gap-4">
      <button type="button" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous" className={SIDE}><ChevronLeft aria-hidden /></button>
      <div onClick={onTap} onTouchStart={(event) => { finger.current = event.touches.length === 1 ? event.touches[0] : null; }} onTouchEnd={onTouchEnd} className="relative isolate flex h-full w-full max-w-[56.25dvh] touch-pan-y overscroll-contain flex-col overflow-hidden bg-bar">
        <DeskPicture key={`behind ${post.id}`} post={post} className="absolute inset-0 -z-10 h-full w-full scale-125 opacity-70 blur-xl" />
        <div className="shrink-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div aria-hidden className="flex gap-1">
            {posts.map(({ id }, index) => <span key={id} className={`h-1 min-w-0 flex-1 rounded-full ${index <= at ? "bg-white" : "bg-white/35"}`} />)}
          </div>
          <div className="flex items-center justify-between py-1 text-white">
            <p aria-live="polite" className="text-sm font-semibold [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{at + 1} of {posts.length}</p>
            <button ref={close} type="button" onClick={onClose} aria-label="Close" className="btn-icon -mr-1 rounded-full text-white hover:bg-white/20"><X aria-hidden /></button>
          </div>
        </div>
        <div key={post.id} className="flex min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className={`m-auto w-full ${post.film ? "h-full max-h-[75dvh]" : ""}`}><DeskItem post={post} writeHref={hrefOf(post)} /></div>
        </div>
      </div>
      <button type="button" onClick={() => go(1)} aria-label={at === posts.length - 1 ? "Finish" : "Next"} className={SIDE}><ChevronRight aria-hidden /></button>
      </div>
    </div>,
    document.body
  );
}
