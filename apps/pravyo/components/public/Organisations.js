import Link from "next/link";
import { ChevronRight } from "lucide-react";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";

const SeeAll = () => <Link href="/organisations" className="inline-flex min-h-10 items-center text-sm font-semibold text-brand-strong">See all</Link>;

/**
 * Beside the page on a wide computer: the organisations with their logos, under the menu.
 * No button to register here: a school could take it for its own (owner, 2026-12-26).
 */
export function OrganisationsCard({ shown, more }) {
  if (shown.length === 0) return null;
  return (
    <section aria-label="Organisations" className="card mt-4 p-3">
      <h2 className="px-2 text-2xs font-semibold text-muted">Organisations</h2>
      <ul className="m-0 mt-1 list-none p-0">
        {shown.map(({ id, name, logoUrl }) => (
          <li key={id}>
            <Link href={`/organisations/${id}`} className="flex min-h-12 items-center gap-2.5 rounded-control px-2 py-1 text-sm font-semibold text-ink no-underline hover:bg-surface-2">
              <SchoolLogoMark imageUrl={logoUrl} name={name} className="h-9 w-9" shapeClassName="rounded-control" />
              <span className="line-clamp-2 min-w-0 break-words">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
      {more && <div className="px-2"><SeeAll /></div>}
    </section>
  );
}

/** The same on a phone, a tablet and a small computer, where nothing stands beside the page: one sliding row. */
export function OrganisationsRow({ shown, more }) {
  if (shown.length === 0) return null;
  return (
    <section aria-label="Organisations">
      <div className="mb-1 flex min-h-10 items-center justify-between gap-3"><h2>Organisations</h2>{more && <SeeAll />}</div>
      <ul className="scrollbar-hidden -mx-4 my-0 flex list-none gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0.5">
        {shown.map(({ id, name, logoUrl }) => (
          <li key={id} className="shrink-0">
            <Link href={`/organisations/${id}`} title={name} className="flex w-[4.75rem] flex-col items-center gap-1.5 text-center">
              <SchoolLogoMark imageUrl={logoUrl} name={name} className="h-14 w-14" shapeClassName="rounded-control" />
              <span className="line-clamp-2 w-full break-words text-xs leading-4 text-ink">{name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One organisation in the full list. */
export function OrganisationRow({ organisation: { id, name, type, place, logoUrl } }) {
  return (
    <li>
      <Link href={`/organisations/${id}`} className="list-row">
        <SchoolLogoMark imageUrl={logoUrl} name={name} className="h-12 w-12" shapeClassName="rounded-control" />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{name}</span>
          <span className="block text-sm text-muted">{[type, place].filter(Boolean).join("\u00a0· ")}</span>
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}
