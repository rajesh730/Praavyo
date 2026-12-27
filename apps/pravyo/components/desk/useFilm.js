"use client";

import { useEffect } from "react";
import FilmPlayer from "@/components/desk/FilmPlayer";
import useDeviceList from "@/lib/client/useDeviceList";
import useLayer from "@/lib/client/useLayer";
import { READY_LESSONS } from "@/lib/desk/readyFilms";

export const LESSONS_DONE = "desk-lessons-done";
export const questionsOf = (film) => READY_LESSONS.find((lesson) => lesson.film === film)?.questions || [];

/** Phones allow sound only when it begins in the tap itself: call this there. Null where there is no sound. */
export function newSound() {
  const Sound = window.AudioContext || window.webkitAudioContext;
  const audio = Sound ? new Sound() : null;
  audio?.resume().catch(() => {});
  return audio;
}

/** [start({ film, title }), the player to draw]. Call `start` in the tap itself. */
export default function useFilm() {
  const [shown, show, hide] = useLayer();
  const [, done] = useDeviceList(LESSONS_DONE);
  useEffect(() => () => { shown?.audio?.close().catch(() => {}); }, [shown]);

  const start = ({ film, title }) => show({ film, title, audio: newSound() });
  return [start, shown && <FilmPlayer {...shown} questions={questionsOf(shown.film)} onDone={() => done(shown.film)} onClose={hide} />];
}
