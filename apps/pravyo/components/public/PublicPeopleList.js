"use client";

import Link from "next/link";
import { useState } from "react";
import ListSearch from "@/components/shared/ListSearch";
import useShowMore from "@pravyo/ui/showMore";

const FEW = 8;

/**
 * People and their certificates, open to everyone: one line each.
 *
 * `people`: { id, name, prize, schoolId, schoolName, grade, url, find, event },
 * where `find` is anything else a visitor may search by, and `event`, on a page
 * of many events, is { title, href }. `filters`: the lists to
 * choose from, each { name, of(person), text(value) }. A short list has neither.
 * `oneSchool`: all are of the one school this page already names, so it is not repeated.
 */
export default function PublicPeopleList({ people, searchLabel, filters = [], oneSchool = false }) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState({});
  const term = query.trim().toLowerCase();
  const matching = people.filter((person) =>
    filters.every(({ name, of }) => !chosen[name] || of(person) === chosen[name])
    && (!term || [person.name, person.schoolName, person.event?.title, person.find].filter(Boolean).join(" ").toLowerCase().includes(term)));
  const [shown, more] = useShowMore(matching);
  const selects = filters.map(({ name, of, text = (value) => value }) => ({
    name, value: chosen[name] || "", onChange: (value) => setChosen({ ...chosen, [name]: value }),
    options: [...new Set(people.map(of).filter(Boolean))].map((value) => [value, text(value)]),
  }));

  return (
    <div className="space-y-3">
      {people.length > FEW && (
        <ListSearch label={searchLabel} search={query} onSearch={setQuery} onClear={() => { setQuery(""); setChosen({}); }} selects={selects} />
      )}
      {shown.length === 0 ? <p className="py-4 text-center text-sm text-muted">Nobody matches.</p> : (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {shown.map((person) => (
            <li key={person.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
                  {person.name}
                  {person.prize && <span className="badge badge-warning">{person.prize}</span>}
                </span>
                {(!oneSchool || person.grade) && <span className="block text-sm text-muted">
                  {!oneSchool && (person.schoolId ? <Link href={`/schools/${person.schoolId}`} className="hover:text-brand-strong">{person.schoolName || "School"}</Link> : person.schoolName || "No school on Praavyo")}
                  {!oneSchool && person.grade && "\u00a0· "}
                  {person.grade}
                </span>}
                {person.event && (
                  <span className="block text-sm text-muted">
                    {person.event.href ? <Link href={person.event.href} className="hover:text-brand-strong">{person.event.title}</Link> : person.event.title}
                  </span>
                )}
              </span>
              {person.url && <a href={person.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 shrink-0 items-center text-sm font-semibold text-brand-strong">Certificate</a>}
            </li>
          ))}
        </ul>
      )}
      {more}
    </div>
  );
}
