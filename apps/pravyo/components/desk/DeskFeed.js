"use client";

import StoryCard from "@/components/desk/StoryCard";
import useStories from "@/components/desk/useStories";
import { DESK_SECTIONS, sectionOf } from "@/lib/desk/deskPlan";

/**
 * What Praavyo Desk put out in the last 24 hours, as up to three small cards:
 * lessons, motivation, and what students reply to. A card opens its own posts
 * over the whole screen, beginning with the first one not seen yet, and after the last
 * it is closed again. `posts`: the oldest first.
 */
export default function DeskFeed({ posts, student, canWrite }) {
  const [open, seen, stories] = useStories({ student, canWrite });
  const cards = Object.entries(DESK_SECTIONS)
    .map(([section, name]) => ({ section, name, group: posts.filter((post) => sectionOf(post) === section) }))
    .filter(({ group }) => group.length);
  return (
    <>
      <ul aria-label="Praavyo Desk" className="m-0 grid max-w-md list-none grid-cols-3 gap-2 p-0">
        {cards.map(({ section, name, group }) => {
          const unseen = group.findIndex(({ id }) => !seen(id));
          return <li key={section} className="min-w-0"><StoryCard post={group.at(-1)} name={name} isNew={unseen >= 0} onOpen={() => open(name, group, Math.max(unseen, 0))} className="h-44 sm:h-52" /></li>;
        })}
      </ul>
      {stories}
    </>
  );
}
