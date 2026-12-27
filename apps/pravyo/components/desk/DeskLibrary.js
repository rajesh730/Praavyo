"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import LessonReels from "@/components/desk/LessonReels";
import StoryCard from "@/components/desk/StoryCard";
import useStories from "@/components/desk/useStories";
import EmptyState from "@/components/shared/EmptyState";
import { DESK_SECTIONS } from "@/lib/desk/deskPlan";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";

const PARTS = { learn: "Videos", motivation: DESK_SECTIONS.motivation, reply: DESK_SECTIONS.reply };

function Shelf({ name, posts, student, canWrite }) {
  const [open, seen, stories] = useStories({ student, canWrite });
  const [shown, more] = useShowMore(posts, 24);
  if (!posts.length) return <div className="card"><EmptyState icon={Lightbulb} title="Nothing here yet" /></div>;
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

/**
 * Everything from Praavyo Desk after its day on the Wall, in three parts.
 * `reels`: the videos one on a screen, as students learn with them. `first`: the film to begin with.
 */
export default function DeskLibrary({ library, reels = false, first, student, canWrite }) {
  const [part, setPart] = useState(() => Object.keys(PARTS).find((key) => library[key].length) || "learn");
  const asReels = reels && part === "learn" && library.learn.length > 0;
  const parts = <ListTabs label="Learn" active={part} onChange={setPart} tabs={Object.entries(PARTS).map(([key, label]) => ({ key, label, count: library[key].length }))} />;
  if (asReels) return <LessonReels lessons={library.learn.map((post) => ({ ...post, subject: post.column }))} first={first} top={<div className="flex shrink-0 justify-center px-2 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top))]">{parts}</div>} />;
  return (
    <div className="space-y-3">
      {parts}
      <Shelf key={part} name={PARTS[part]} posts={library[part]} student={student} canWrite={canWrite} />
    </div>
  );
}
