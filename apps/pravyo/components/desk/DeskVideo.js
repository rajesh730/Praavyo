"use client";

import { Play } from "lucide-react";
import { OnPicture } from "@/components/desk/DeskPoster";
import useFilm, { questionsOf } from "@/components/desk/useFilm";
import { filmCover } from "@/lib/client/deskFilm";
import { plural } from "@/lib/shared/plural";

/** A Praavyo Desk video or lesson: its cover, and the film over the whole screen when it is pressed. */
export default function DeskVideo({ post }) {
  const [start, player] = useFilm();
  const lesson = post.kind === "lesson";
  return (
    <section aria-label={post.title} className="relative isolate flex h-full min-h-96 min-w-0 flex-col justify-end overflow-hidden rounded-card bg-bar">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small ready-made cover from public/ */}
      <img src={filmCover(post.film)} alt="" loading="lazy" className="absolute inset-x-0 top-0 -z-10 h-[calc(100%-3rem)] w-full object-cover object-[50%_25%]" />
      {lesson && (
        <div className="bg-gradient-to-b from-bar/90 to-transparent px-5 pb-8 pt-4 text-white">
          <p className="text-sm font-semibold text-marigold">{post.column}{"\u00a0· "}{plural(questionsOf(post.film).length, "question")}</p>
          <p className="text-xl font-bold leading-snug [overflow-wrap:anywhere]">{post.title}</p>
          {post.ne && <p lang="ne" className="[overflow-wrap:anywhere]">{post.ne}</p>}
        </div>
      )}
      <button type="button" onClick={() => start(post)} aria-label={`Play ${lesson ? "lesson" : "video"}: ${post.title}`} className="grid flex-1 place-items-end justify-center pb-5">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-black/55 text-white"><Play aria-hidden size={28} className="translate-x-0.5" /></span>
      </button>
      <OnPicture post={post} />
      {player}
    </section>
  );
}
