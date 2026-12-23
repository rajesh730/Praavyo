import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** One small box per record in a profile; each opens its own page. */
export default function ProfileBoxes({ boxes, loading = false }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3" role="status" aria-label="Loading">
        {boxes.map((box) => <div key={box.href} className="skeleton h-36 rounded-card" />)}
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {boxes.map(({ href, icon: Icon, title, count, text }) => (
        <li key={href}>
          <Link href={href} className="card flex h-full min-h-36 flex-col p-4 transition-colors hover:border-brand-line hover:bg-surface-2">
            <span className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-soft text-brand-strong"><Icon aria-hidden size={20} /></span>
              {count > 0
                ? <span className="text-2xl font-semibold tabular-nums text-ink">{count}</span>
                : <ChevronRight aria-hidden size={18} className="text-subtle" />}
            </span>
            <span className="mt-3 block font-semibold text-ink">{title}</span>
            <span className="mt-0.5 line-clamp-2 text-sm text-muted">{text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
