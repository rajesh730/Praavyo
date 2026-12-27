"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { playScene, sceneStill } from "@/lib/client/deskScene";

/** A moving picture that shows what a quote means. It moves only while it is on the screen. A device set to less motion, or to save data, shows a still with a play button. */
export default function DeskScene({ look, className }) {
  const canvas = useRef(null);
  const [moving, setMoving] = useState(false);
  const [waits, setWaits] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    if (!pressed && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData)) {
      const tell = setTimeout(() => setWaits(true), 0);
      return () => clearTimeout(tell);
    }
    let scene = null;
    let seen = false;
    let gone = false;
    let asked = false;
    const watch = new IntersectionObserver(async ([entry]) => {
      seen = entry.isIntersecting;
      if (!seen) { scene?.pause(); return; }
      if (scene) { scene.go(); return; }
      if (asked) return;
      asked = true;
      try {
        scene = await playScene(look, canvas.current, () => { watch.disconnect(); setMoving(false); });
        if (gone) return;
        setMoving(true);
        if (seen) scene.go();
      } catch { /* The still stays. */ }
    }, { threshold: 0.4 });
    watch.observe(canvas.current);
    return () => { gone = true; watch.disconnect(); scene?.pause(); };
  }, [look, pressed]);

  return (
    <div className={`${className} overflow-hidden bg-bar`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small, already the right size */}
      <img src={sceneStill(look)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-bottom" />
      <canvas ref={canvas} aria-hidden className={`absolute inset-0 h-full w-full object-cover object-bottom transition-opacity duration-500 ${moving ? "opacity-100" : "opacity-0"}`} />
      {waits && !pressed && <button type="button" aria-label="Play this picture" onClick={() => setPressed(true)} className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-bar/80 text-white"><Play aria-hidden className="size-5" /></button>}
    </div>
  );
}
