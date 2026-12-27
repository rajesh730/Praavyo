"use client";

import PosterArt from "@/components/desk/PosterArt";
import { filmCover } from "@/lib/client/deskFilm";
import { sceneStill } from "@/lib/client/deskScene";
import { READY_SCENES } from "@/lib/desk/readyScenes";

/** A post has no picture of its own, so its column has a colour. */
const COLOURS = {
  "Word of the Day": "from-[#0d4093] to-[#062350]",
  "Science Corner": "from-[#0f6b63] to-[#07332f]",
  "Riddle Time": "from-[#6b2f86] to-[#331341]",
  "Know Nepal": "from-[#a3292b] to-[#4c1014]",
  "Finish the Story": "from-[#8a4a12] to-[#432106]",
  "Study Smart": "from-[#285c9e] to-[#0f2a50]",
  "Poem of the Week": "from-[#963560] to-[#46142c]",
  "AI and You": "from-[#34458f] to-[#161e45]",
  "Living Together": "from-[#2c6b38] to-[#113018]",
};

/** What stands behind a story: its still picture, or the colour of its column. Nothing here moves. */
export default function DeskPicture({ post, className }) {
  const still = post.film ? filmCover(post.film) : Object.hasOwn(READY_SCENES, post.look || "") ? sceneStill(post.look) : "";
  // eslint-disable-next-line @next/next/no-img-element -- small, already the right size
  if (still) return <img src={still} alt="" loading="lazy" className={`${className} object-cover`} />;
  if (post.kind === "poster") return <PosterArt look={post.look} className={className} />;
  return <span aria-hidden className={`${className} bg-gradient-to-b ${COLOURS[post.column] || "from-[#0d4093] to-[#062350]"}`} />;
}
