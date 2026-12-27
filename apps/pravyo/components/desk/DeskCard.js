"use client";

import { useState } from "react";
import Link from "next/link";
import { Newspaper } from "lucide-react";
import AppDate from "@/components/common/AppDate";

/** Words between single stars lean: *Curious*. */
const leaning = (text) => text.split(/\*([^*\n]+)\*/).map((part, index) => (index % 2 ? <em key={index}>{part}</em> : part));

/**
 * One post by Praavyo Desk, in English with Nepali one tap away.
 * `writeHref`: where "Write yours" goes. Without it there is no button.
 */
export default function DeskCard({ post, writeHref = "" }) {
  const [nepali, setNepali] = useState(false);
  const lang = nepali ? "ne" : "en";
  const task = post.task[lang] || post.task.en;
  return (
    <section aria-label={post.title} className="card h-full min-w-0 p-4">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-warning-soft text-warning"><Newspaper aria-hidden size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Praavyo Desk</span>
          <span className="block text-xs text-muted">{post.column}{post.day && <>{"\u00a0· "}{post.isToday ? "Today" : <AppDate value={`${post.day}T06:15:00Z`} />}</>}</span>
        </span>
        {post.ne && <button type="button" onClick={() => setNepali(!nepali)} className="btn btn-ghost btn-sm shrink-0" lang={nepali ? "en" : "ne"}>{nepali ? "English" : "नेपाली"}</button>}
      </div>
      <h2 className="text-lg [overflow-wrap:anywhere]">{post.title}</h2>
      <p lang={lang} className="mt-1 whitespace-pre-line text-ink [overflow-wrap:anywhere]">{leaning(nepali ? post.ne : post.en)}</p>
      {task && <p lang={lang} className="mt-3 border-l-4 border-marigold pl-3 font-semibold text-ink [overflow-wrap:anywhere]">{task}</p>}
      {writeHref && <Link href={writeHref} className="btn btn-primary btn-sm mt-3">Write yours</Link>}
      {post.answer?.en && <p lang={lang} className="mt-3 border-t border-line pt-3 text-sm text-muted [overflow-wrap:anywhere]"><span lang="en">Answer:</span> {post.answer[lang] || post.answer.en}</p>}
    </section>
  );
}
