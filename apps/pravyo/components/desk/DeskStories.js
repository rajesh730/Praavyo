"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Pointer, X } from "lucide-react";
import DeskItem from "@/components/desk/DeskItem";
import DeskPicture from "@/components/desk/DeskPicture";
import useDeviceList from "@/lib/client/useDeviceList";

const SIDE = "btn-icon shrink-0 rounded-full bg-white/15 text-white hover:bg-white/30 max-sm:hidden";
/** A finger that moved this far to the side meant to swipe. */
const SWIPE = 45;
/** More posts than this have no lines on top: they would be too thin to see. */
const MOST_LINES = 15;

/**
 * One group of Praavyo Desk posts over the whole screen. A post follows the
 * finger and the next one slides in; a tap on a side or the arrow keys do the
 * same. After the last one it closes. `name`: the group's.
 */
export default function DeskStories({ name, posts, first, hrefOf, onSeen, onClose }) {
  const [at, setAt] = useState(first);
  const post = posts[at];
  const finger = useRef(null);
  const close = useRef(null);
  const slides = useRef(null);
  const [knows, learned] = useDeviceList("desk-tips");

  const go = (step) => {
    learned("swipe");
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
  /** Moves the slides with the finger. Without a number they slide to their places. */
  const drag = (x) => {
    slides.current.classList.toggle("is-dragged", x !== undefined);
    slides.current.style.setProperty("--drag", `${x || 0}px`);
  };
  const onTouchStart = (event) => {
    const one = event.touches.length === 1 && isHere(event) ? event.touches[0] : null;
    finger.current = one && { x: one.clientX, y: one.clientY, sideways: false };
    if (!one) drag();
  };
  const onTouchMove = (event) => {
    const from = finger.current;
    if (!from) return;
    const [x, y] = [event.touches[0].clientX - from.x, event.touches[0].clientY - from.y];
    if (!from.sideways && Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) from.sideways = true;
    // Nothing stands before the first one: it gives way only a little.
    if (from.sideways) drag(at === 0 && x > 0 ? x / 4 : x);
  };
  const onTouchEnd = (event) => {
    const from = finger.current;
    finger.current = null;
    drag();
    if (!from?.sideways || event.type === "touchcancel") return;
    const x = event.changedTouches[0].clientX - from.x;
    if (Math.abs(x) > SWIPE) go(x < 0 ? 1 : -1);
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[90] bg-black">
      <div className="flex h-full items-center justify-center gap-4">
      <button type="button" onClick={() => go(-1)} disabled={at === 0} aria-label="Previous" className={SIDE}><ChevronLeft aria-hidden /></button>
      <div className="relative isolate h-full w-full max-w-[56.25dvh] overflow-hidden bg-bar">
        <div ref={slides} onClick={onTap} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} className="story-slides absolute inset-0 touch-pan-y">
          {posts.map((one, index) => Math.abs(index - at) < 2 && (
            <div key={one.id} inert={index !== at} style={{ "--place": index - at }} className="isolate flex flex-col overflow-hidden bg-bar">
              <DeskPicture post={one} className="absolute inset-0 -z-10 h-full w-full scale-125 opacity-70 blur-xl" />
              <div className="mt-[calc(4rem+env(safe-area-inset-top))] flex min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                <div className={`m-auto w-full ${one.film ? "h-full max-h-[75dvh]" : ""}`}><DeskItem post={one} writeHref={hrefOf(one)} /></div>
              </div>
            </div>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div aria-hidden className="flex h-1 gap-1">
            {posts.length <= MOST_LINES && posts.map(({ id }, index) => <span key={id} className={`min-w-0 flex-1 rounded-full ${index <= at ? "bg-white" : "bg-white/35"}`} />)}
          </div>
          <div className="flex items-center justify-between py-1 text-white">
            <p aria-live="polite" className="min-w-0 truncate text-sm font-semibold [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{name}{"\u00a0· "}{at + 1} of {posts.length}</p>
            <button ref={close} type="button" onClick={onClose} aria-label="Close" className="btn-icon pointer-events-auto -mr-1 rounded-full text-white hover:bg-white/20"><X aria-hidden /></button>
          </div>
        </div>
        {posts.length > 1 && !knows("swipe") && (
          <p className="pointer-events-none absolute inset-x-0 bottom-[12%] z-10 m-0 hidden justify-center pointer-coarse:flex">
            <span className="story-hand flex items-center gap-2 rounded-full bg-black/75 px-4 py-2 text-sm font-semibold text-white"><Pointer aria-hidden size={22} /> Swipe</span>
          </p>
        )}
      </div>
      <button type="button" onClick={() => go(1)} aria-label={at === posts.length - 1 ? "Finish" : "Next"} className={SIDE}><ChevronRight aria-hidden /></button>
      </div>
    </div>,
    document.body
  );
}
