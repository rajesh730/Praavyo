import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** "Who are you?" before a form: one row for each kind of person, { href, icon, title, titleNe, about }. */
export default function ChoiceList({ choices }) {
  return (
    <ul className="list m-0 list-none divide-y divide-line p-0">
      {choices.map(({ href, icon: Icon, title, titleNe, about }) => (
        <li key={href}>
          <Link href={href} className="list-row">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-xl text-brand"><Icon /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{title} <span className="cas-ne font-normal text-muted">{titleNe}</span></span>
              <span className="block text-sm text-muted">{about}</span>
            </span>
            <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-subtle" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
