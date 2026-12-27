"use client";

import StoryCard from "@/components/desk/StoryCard";
import useStories from "@/components/desk/useStories";
import useShowMore from "@pravyo/ui/showMore";

/** Praavyo Desk posts as small cards, for a school. A tap opens them over the whole screen. */
export default function DeskShelf({ name, posts }) {
  const [open, seen, stories] = useStories({ canWrite: false });
  const [shown, more] = useShowMore(posts, 24);
  return (
    <>
      <ul aria-label={name} className="m-0 grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-4 lg:grid-cols-6">
        {shown.map((post, index) => <li key={post.id} className="min-w-0"><StoryCard post={post} isNew={!seen(post.id)} onOpen={() => open(name, posts, index)} className="h-44 sm:h-52" /></li>)}
      </ul>
      {more}
      {stories}
    </>
  );
}
