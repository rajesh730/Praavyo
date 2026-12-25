"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";

/** The schools in a public event or training: `schools` is { id, name, location, note }. Nothing before the first one joins. */
export default function PublicSchoolList({ schools }) {
  const [shown, more] = useShowMore(schools);
  if (schools.length === 0) return null;
  return (
    <section>
      <h2 className="text-base font-semibold text-ink">Schools taking part <span className="font-medium text-muted">{schools.length}</span></h2>
      <ul className="list m-0 mt-2 list-none divide-y divide-line p-0">
        {shown.map(({ id, name, location, note }) => (
          <li key={id}>
            <Link href={`/schools/${id}`} className="list-row">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{name}</span>
                {location && <span className="block text-sm text-muted">{location}</span>}
                {note && <span className="block text-sm text-muted">{note}</span>}
              </span>
              <ChevronRight aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}
