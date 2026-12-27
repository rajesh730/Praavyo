"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import LessonQuestion from "@/components/desk/LessonQuestion";
import { playFilm } from "@/lib/client/deskFilm";

export const ROUND = "btn-icon shrink-0 rounded-full bg-black/45 text-white hover:bg-black/65";
const NOTHING = [];

/**
 * One Praavyo Desk film, playing from the moment it is drawn, and its buttons. It fills the box around it.
 * `audio`: an AudioContext made in a tap, or a phone stays silent. `questions` come only when the film is over.
 * `onDone`: watched to the end. `after`: [label, press] beside "Watch again". `children`: more round buttons.
 */
export default function FilmScreen({ film, title, audio, questions = NOTHING, onDone, after, children }) {
  const picture = useRef(null);
  const words = useRef(null);
  const player = useRef(null);
  const finish = useRef(null);
  const [state, setState] = useState("loading");
  const [muted, setMuted] = useState(false);
  const [heard, setHeard] = useState(false);
  const [language, setLanguage] = useState("");
  const [asked, setAsked] = useState(0);
  const [rights, setRights] = useState(0);
  useEffect(() => {
    finish.current = () => { onDone?.(); setAsked(0); setRights(0); setState(questions.length ? "asking" : "ended"); };
  });

  useEffect(() => {
    let gone = false;
    // A new canvas each time: one that a 3D film has left cannot be drawn on again.
    const canvas = document.createElement("canvas");
    picture.current.replaceChildren(canvas);
    playFilm(film, { canvas, layer: words.current, audio, onEnd: () => { if (!gone) finish.current(); } }).then((made) => {
      if (gone) { made.stop(); return; }
      player.current = made;
      setHeard(made.heard);
      setLanguage(made.speak ? "ne" : "");
      setState("playing");
    }, () => { if (!gone) setState("failed"); });
    const away = () => { if (document.hidden && player.current) { player.current.pause(); setState((now) => (now === "playing" ? "paused" : now)); } };
    document.addEventListener("visibilitychange", away);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", away);
      player.current?.stop();
      player.current = null;
    };
  }, [film, audio]);

  const toggle = () => {
    if (!player.current || state === "asking") return;
    if (state === "playing") { player.current.pause(); setState("paused"); } else { player.current.play(); setState("playing"); }
  };
  const mute = () => { player.current?.mute(!muted); setMuted(!muted); };
  const speak = () => { const other = language === "ne" ? "en" : "ne"; player.current?.speak(other); setLanguage(other); };
  const [label, Icon] = { playing: ["Pause", Pause], ended: ["Play again", RotateCcw] }[state] || ["Play", Play];
  const running = state === "playing" || state === "paused";
  const last = asked === questions.length - 1;

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <div ref={picture} role="img" aria-label={title} onClick={toggle} className="absolute inset-0 grid place-items-center [container-type:size]" />
      <div ref={words} className="pointer-events-none absolute inset-0" />
      {state === "loading" && <p role="status" className="absolute inset-0 grid place-items-center text-white">Loading…</p>}
      {state === "failed" && <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center text-white">This video could not be played. Check your internet and try again.</p>}
      {(state === "paused" || (state === "ended" && !questions.length)) && <button type="button" onClick={toggle} aria-label={label} className="absolute inset-0 m-auto grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white"><Icon aria-hidden size={28} /></button>}
      <div className="absolute inset-x-0 top-0 flex justify-end gap-2 p-3 pt-[max(0.75rem,var(--film-top,env(safe-area-inset-top)))]">
        {running && language && <button type="button" onClick={speak} lang={language === "ne" ? "en" : "ne"} className="min-h-11 rounded-full bg-black/45 px-4 text-sm font-semibold text-white hover:bg-black/65">{language === "ne" ? "English" : "नेपाली"}</button>}
        {state === "playing" && <button type="button" onClick={toggle} aria-label={label} className={ROUND}><Icon aria-hidden /></button>}
        {running && heard && <button type="button" onClick={mute} aria-pressed={muted} aria-label="Mute" className={ROUND}>{muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}</button>}
        {children}
      </div>
      {state === "asking" && <LessonQuestion key={asked} question={questions[asked]} next={last ? "See my result" : "Next question"} onAnswer={(right) => right && setRights((now) => now + 1)} onGo={() => { if (last) setState("ended"); else setAsked(asked + 1); }} />}
      {state === "ended" && questions.length > 0 && (
        <div role="status" className="absolute inset-x-4 bottom-[8%] z-10 rounded-card bg-surface p-4 text-center text-ink shadow-pop">
          <p className="text-lg font-bold">{rights} of {questions.length} right</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={toggle} className="btn btn-secondary flex-1">Watch again</button>
            {after && <button type="button" onClick={after[1]} className="btn btn-primary flex-1">{after[0]}</button>}
          </div>
        </div>
      )}
    </div>
  );
}
