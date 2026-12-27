"use client";

import { Lightbulb, PenLine, Play, Sparkles } from "lucide-react";
import DeskPicture from "@/components/desk/DeskPicture";
import DeskStories from "@/components/desk/DeskStories";
import useDeviceList from "@/lib/client/useDeviceList";
import useLayer from "@/lib/client/useLayer";

/** The small sign on a story: what waits inside. */
const SIGNS = { post: ["Write", PenLine], poster: ["Motivation", Sparkles], video: ["Motivation", Play], lesson: ["Lesson", Lightbulb] };

/**
 * What Praavyo Desk put out in the last days, as one sliding row of small
 * cards. A tap opens it over the whole screen, and the next is a swipe away.
 * `student`: Write yours opens a new piece, not the sign-in.
 */
export default function DeskFeed({ posts, student = false, canWrite = true }) {
  const [open, show, hide] = useLayer();
  const [seen, markSeen] = useDeviceList("desk-seen");
  const hrefOf = ({ id }) => (!canWrite ? "" : student ? `/student/writing/new?desk=${encodeURIComponent(id)}` : "/student/login");
  return (
    <>
      <ul aria-label="Praavyo Desk" className="scrollbar-hidden -mx-4 my-0 flex list-none gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0.5">
        {posts.map((post, index) => {
          const [name, Sign] = SIGNS[post.kind] || SIGNS.post;
          return (
            <li key={post.id} className="shrink-0">
              <button type="button" onClick={() => show({ first: index })} className="relative isolate flex h-44 w-[6.5rem] flex-col justify-between overflow-hidden rounded-card bg-bar p-2 text-left text-white sm:h-52 sm:w-32">
                {/* A video's cover has its words on top, and the title stands below: only the picture shows. */}
                <DeskPicture post={post} className={`absolute inset-0 -z-20 h-full w-full ${post.kind === "video" ? "origin-[50%_74%] scale-[2.1]" : ""}`} />
                <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-gradient-to-t from-black/85 to-transparent" />
                <span role="img" aria-label={name} className={`grid h-9 w-9 place-items-center rounded-full border-[3px] bg-bar ${seen(post.id) ? "border-white/60" : "border-marigold"}`}><Sign aria-hidden size={16} /></span>
                <span className="line-clamp-4 text-xs font-semibold leading-4 [overflow-wrap:anywhere]">{post.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open && <DeskStories posts={posts} first={open.first} hrefOf={hrefOf} onSeen={markSeen} onClose={hide} />}
    </>
  );
}
