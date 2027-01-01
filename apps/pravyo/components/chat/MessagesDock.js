"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, ChevronUp, MessageCircle } from "lucide-react";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

const StudentChats = dynamic(() => import("./StudentChats"));

// The window stays as it was while the student goes from screen to screen.
let kept = { shown: false, chat: "" };

/** Messages in the bottom corner of a laptop (owner, 2027-01-01). Phones have the sign beside the bell. */
export default function MessagesDock() {
  const [now, setNow] = useState(kept);
  const { getCount } = useWorkIndicators();
  const change = (next) => { kept = { ...kept, ...next }; setNow(kept); };
  const count = getCount("student.messages");
  const Arrow = now.shown ? ChevronDown : ChevronUp;
  return (
    <section aria-label="Messages" className={`cas-print-hide fixed bottom-0 right-6 z-[45] hidden flex-col overflow-hidden rounded-t-card border border-b-0 border-line bg-surface shadow-pop lg:flex ${now.shown ? "h-[min(34rem,calc(100dvh-5.5rem))] w-88" : "w-72"}`}>
      <button type="button" aria-expanded={now.shown} onClick={() => change({ shown: !now.shown })} className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line px-4 text-left font-semibold text-ink hover:bg-surface-2">
        <MessageCircle aria-hidden size={20} className="text-brand-strong" />
        <span className="flex-1">Messages</span>
        {!now.shown && count > 0 && <span className="count-badge">{count > 9 ? "9+" : count}<span className="sr-only"> new</span></span>}
        <Arrow aria-hidden size={20} className="text-muted" />
      </button>
      {now.shown && <div className="min-h-0 flex-1"><StudentChats open={now.chat} onOpen={(chat) => change({ chat })} /></div>}
    </section>
  );
}
