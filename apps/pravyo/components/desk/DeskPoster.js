"use client";

import { useState } from "react";
import DeskScene from "@/components/desk/DeskScene";
import PosterArt from "@/components/desk/PosterArt";
import AppDate from "@/components/common/AppDate";
import { READY_SCENES } from "@/lib/desk/readyScenes";

/** Praavyo Desk's name on a picture. `day`: when readers got it. */
export function OnPicture({ post, children }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 bg-bar pl-4 pr-2 text-white">
      <span className="min-w-0 flex-1 text-sm font-semibold">
        Praavyo Desk
        {post.day && <span className="font-normal">{"\u00a0· "}{post.isToday ? "Today" : <AppDate value={`${post.day}T06:15:00Z`} />}</span>}
      </span>
      {children}
    </div>
  );
}

/** A quote on a drawn picture, moving or still, in English with Nepali one tap away. It asks for nothing. */
export default function DeskPoster({ post }) {
  const [nepali, setNepali] = useState(false);
  const moves = Object.hasOwn(READY_SCENES, post.look);
  const Picture = moves ? DeskScene : PosterArt;
  return (
    <section aria-label={post.title} className={`relative isolate flex h-full min-h-96 min-w-0 flex-col justify-between overflow-hidden rounded-card ${moves ? "aspect-[3/4] max-h-[38rem] w-full" : ""}`}>
      <Picture key={post.look} look={post.look} className="absolute inset-x-0 top-0 -z-10 h-[calc(100%-3rem)] w-full" />
      <p lang={nepali ? "ne" : "en"} className="px-5 pt-5 text-2xl font-bold text-white [overflow-wrap:anywhere] [text-shadow:0_1px_10px_rgb(5_24_54/0.45)]">{nepali ? post.ne : post.en}</p>
      <OnPicture post={post}>
        {post.ne && <button type="button" onClick={() => setNepali(!nepali)} className="btn btn-ghost btn-sm shrink-0 text-white hover:bg-white/15 hover:text-white" lang={nepali ? "en" : "ne"}>{nepali ? "English" : "नेपाली"}</button>}
      </OnPicture>
    </section>
  );
}
