"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import FilmPlayer from "@/components/desk/FilmPlayer";
import { OnPicture } from "@/components/desk/DeskPoster";
import { filmCover } from "@/lib/client/deskFilm";

/** A Praavyo Desk video: its cover, and the film over the whole screen when it is pressed. */
export default function DeskVideo({ post }) {
  const [open, setOpen] = useState(false);
  const audio = useRef(null);
  const [sound, setSound] = useState(null);

  const quiet = useCallback(() => { audio.current?.close().catch(() => {}); audio.current = null; }, []);
  useEffect(() => quiet, [quiet]);
  const start = () => {
    // Phones allow sound only when it begins in the tap itself.
    const Sound = window.AudioContext || window.webkitAudioContext;
    audio.current = Sound ? new Sound() : null;
    audio.current?.resume().catch(() => {});
    setSound(audio.current);
    setOpen(true);
  };
  const close = useCallback(() => { setOpen(false); quiet(); }, [quiet]);

  return (
    <section aria-label={post.title} className="relative isolate flex h-full min-h-96 min-w-0 flex-col justify-end overflow-hidden rounded-card bg-bar">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made cover from public/ */}
      <img src={filmCover(post.film)} alt={post.title} loading="lazy" className="absolute inset-x-0 top-0 -z-10 h-[calc(100%-3rem)] w-full object-cover object-[50%_25%]" />
      <button type="button" onClick={start} aria-label={`Play video: ${post.title}`} className="grid flex-1 place-items-end justify-center pb-5">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white"><Play aria-hidden size={28} className="translate-x-0.5" /></span>
      </button>
      <OnPicture post={post} />
      {open && <FilmPlayer film={post.film} title={post.title} audio={sound} onClose={close} />}
    </section>
  );
}
