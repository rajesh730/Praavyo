"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import LessonQuestion from "@/components/desk/LessonQuestion";
import { playFilm } from "@/lib/client/deskFilm";

const ROUND = "btn-icon shrink-0 rounded-full bg-black/45 text-white hover:bg-black/65";

const NOTHING = [];

/**
 * A Praavyo Desk video over the whole screen. `audio`: made in the tap that opened it.
 * `questions`: a lesson stops for each. `onDone`: watched to the end.
 */
export default function FilmPlayer({ film, title, audio, questions = NOTHING, onDone, onClose }) {
  const canvas = useRef(null);
  const player = useRef(null);
  const close = useRef(null);
  const [state, setState] = useState("loading");
  const [muted, setMuted] = useState(false);
  const [heard, setHeard] = useState(true);
  const [asked, setAsked] = useState(0);
  const [rights, setRights] = useState(0);
  const finish = useRef(onDone);
  useEffect(() => { finish.current = onDone; });

  useEffect(() => {
    let gone = false;
    const page = document.documentElement;
    const scroll = page.style.overflow;
    page.style.overflow = "hidden";
    close.current?.focus();
    playFilm(film, canvas.current, audio, () => { setState("ended"); finish.current?.(); }, {
      stops: questions.map(({ at }) => at),
      onStop: (index) => { setAsked(index); setState("asking"); },
    }).then((made) => {
      if (gone) { made.stop(); return; }
      player.current = made;
      setHeard(made.heard);
      setState("playing");
    }, () => { if (!gone) setState("failed"); });
    const away = () => { if (document.hidden && player.current) { player.current.pause(); setState((now) => (now === "playing" ? "paused" : now)); } };
    document.addEventListener("visibilitychange", away);
    return () => {
      gone = true;
      page.style.overflow = scroll;
      document.removeEventListener("visibilitychange", away);
      player.current?.stop();
      player.current = null;
    };
  }, [film, audio, questions]);

  useEffect(() => {
    const onKey = (event) => {
      if (!["Escape", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.stopPropagation(); // Not for what lies under this film.
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const toggle = () => {
    if (!player.current || state === "asking") return;
    if (state === "ended") setRights(0);
    if (state === "playing") { player.current.pause(); setState("paused"); } else { player.current.play(); setState("playing"); }
  };
  const mute = () => { player.current?.mute(!muted); setMuted(!muted); };
  const [label, Icon] = { playing: ["Pause", Pause], ended: ["Play again", RotateCcw] }[state] || ["Play", Play];

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] grid place-items-center bg-black">
      <div className="relative aspect-[9/16] w-[min(100vw,56.25dvh)] overflow-hidden">
        <canvas ref={canvas} role="img" aria-label={title} onClick={toggle} className="block h-full w-full" />
        {state === "loading" && <p role="status" className="absolute inset-0 grid place-items-center text-white">Loading…</p>}
        {state === "asking" && <LessonQuestion key={asked} question={questions[asked]} onAnswer={(right) => right && setRights((now) => now + 1)} onGo={() => { player.current?.play(); setState("playing"); }} />}
        {state === "ended" && questions.length > 0 && (
          <div role="status" className="absolute inset-x-4 bottom-[8%] rounded-card bg-surface p-4 text-center text-ink shadow-pop">
            <p className="text-lg font-bold">{rights} of {questions.length} right</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={toggle} className="btn btn-secondary flex-1">Watch again</button>
              <button type="button" onClick={onClose} className="btn btn-primary flex-1">Done</button>
            </div>
          </div>
        )}
        {state === "failed" && <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-white">This video could not be played. Check your internet and try again.</p>}
        {(state === "paused" || (state === "ended" && !questions.length)) && <button type="button" onClick={toggle} aria-label={label} className="absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white"><Icon aria-hidden size={28} /></button>}
        <div className="absolute inset-x-0 top-0 flex justify-end gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          {state === "playing" && <button type="button" onClick={toggle} aria-label={label} className={ROUND}><Icon aria-hidden /></button>}
          {heard && !["loading", "failed", "asking"].includes(state) && <button type="button" onClick={mute} aria-pressed={muted} aria-label="Mute" className={ROUND}>{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>}
          <button ref={close} type="button" onClick={onClose} aria-label="Close" className={ROUND}><X aria-hidden /></button>
        </div>
      </div>
    </div>,
    document.body
  );
}
