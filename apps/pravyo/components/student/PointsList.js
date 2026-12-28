import Link from "next/link";
import { Award, BookOpenText, CalendarDays, Feather, Sparkles } from "lucide-react";
import { ACTIVITIES } from "@/lib/points/points";
import { plural } from "@/lib/shared/plural";

const ICONS = { words: BookOpenText, writing: Feather, events: CalendarDays, prizes: Award, portfolio: Sparkles };

/** Points, activity by activity. `own`: the student's list, with how to earn more; others see only what there is. */
export default function PointsList({ parts, own = false }) {
  const byId = new Map(parts.map((part) => [part.id, part]));
  return (
    <ul className="m-0 list-none divide-y divide-line p-0">
      {ACTIVITIES.filter(({ id }) => own || byId.get(id)?.count > 0).map(({ id, name, how, each, href }) => {
        const { count, points } = byId.get(id);
        const Icon = ICONS[id];
        const row = (
          <>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-brand-soft text-brand-strong"><Icon aria-hidden size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{own ? how : name}</span>
              <span className="block text-sm text-muted">{own ? `${plural(each, "point")} each${count > 0 ? `, ${count} done` : ""}` : count}</span>
            </span>
            <span className="shrink-0 text-lg font-semibold tabular-nums text-ink">{points}</span>
          </>
        );
        return <li key={id}>{own ? <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">{row}</Link> : <div className="flex items-center gap-3 py-3">{row}</div>}</li>;
      })}
    </ul>
  );
}
