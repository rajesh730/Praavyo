import Link from "next/link";
import { ChevronRight } from "lucide-react";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";

const ITEM = "flex w-[4.75rem] flex-col items-center gap-1.5 text-center";
const NAME = "line-clamp-2 w-full break-words text-xs leading-4 text-ink";

/**
 * The schools as one sliding row of round logos, like stories. A tap opens the
 * school's own page. `schools`: { id, href, name, logoUrl }.
 */
export default function SchoolStories({ schools }) {
  if (schools.length === 0) return null;
  return (
    <section aria-label="Schools">
      <ul className="scrollbar-hidden -mx-4 my-0 flex list-none gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0.5">
        {schools.map(({ id, href, name, logoUrl }) => (
          <li key={id} className="shrink-0">
            <Link href={href} title={name} className={ITEM}>
              <span className="rounded-full border-2 border-marigold p-0.5">
                <SchoolLogoMark imageUrl={logoUrl} name={name} className="h-14 w-14" />
              </span>
              <span className={NAME}>{name}</span>
            </Link>
          </li>
        ))}
        <li className="shrink-0">
          <Link href="/schools" className={ITEM}>
            <span className="rounded-full border-2 border-line p-0.5">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-soft text-brand-strong"><ChevronRight aria-hidden /></span>
            </span>
            <span className={NAME}>All schools</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
