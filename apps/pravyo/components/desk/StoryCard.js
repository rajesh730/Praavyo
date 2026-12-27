import { Lightbulb, PenLine, Play, Sparkles } from "lucide-react";
import DeskPicture from "@/components/desk/DeskPicture";

const SIGNS = { post: PenLine, poster: Sparkles, video: Play, lesson: Lightbulb };

/** A small card that opens a story. `name`: a group's name, over the title of its newest. `isNew`: a gold ring. */
export default function StoryCard({ post, name, isNew, onOpen, className = "" }) {
  const Sign = SIGNS[post.kind] || SIGNS.post;
  return (
    <button type="button" onClick={onOpen} className={`relative isolate flex w-full flex-col justify-between overflow-hidden rounded-card bg-bar p-2 text-left text-white ${className}`}>
      {/* A video's cover has its words on top, and the title stands below: only the picture shows. */}
      <DeskPicture post={post} className={`absolute inset-0 -z-20 h-full w-full ${post.kind === "video" ? "origin-[50%_74%] scale-[2.1]" : ""}`} />
      <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-3/4 bg-gradient-to-t from-black/90 to-transparent" />
      <span className={`grid h-9 w-9 place-items-center rounded-full border-[3px] bg-bar ${isNew ? "border-marigold" : "border-white/60"}`}><Sign aria-hidden size={16} /></span>
      <span className="min-w-0">
        {name && <span className="block text-sm font-bold leading-tight">{name}</span>}
        <span className={`text-xs leading-4 [overflow-wrap:anywhere] ${name ? "mt-0.5 line-clamp-2" : "line-clamp-4 font-semibold"}`}>{post.title}</span>
        {isNew && <span className="sr-only">New</span>}
      </span>
    </button>
  );
}
