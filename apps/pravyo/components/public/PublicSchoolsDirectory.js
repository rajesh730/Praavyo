"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, School } from "lucide-react";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import { plural } from "@/lib/shared/plural";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import useShowMore from "@pravyo/ui/showMore";

const FEW = 8;
const namesOf = (values) => [...new Set(values.filter(Boolean))].sort().map((name) => [name, name]);

/** One school in a list. What is not known, and a number that is zero, is left out. */
export function SchoolRow({ school }) {
  const numbers = [school.studentCount > 0 && plural(school.studentCount, "student"), school.awardCount > 0 && plural(school.awardCount, "award")].filter(Boolean);
  return (
    <li>
      <Link href={school.href} className="list-row">
        <SchoolLogoMark imageUrl={school.logoUrl} name={school.name} className="h-12 w-12 self-start" shapeClassName="rounded-control" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
            {school.name}
            {school.featured && <span className="badge badge-brand">Featured</span>}
          </span>
          {school.place && <span className="block text-sm text-muted">{school.place}</span>}
          {school.about && <span className="mt-0.5 line-clamp-2 text-sm text-body">{school.about}</span>}
          {numbers.length > 0 && <span className="mt-0.5 block text-sm text-muted">{numbers.join("\u00a0· ")}</span>}
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}

/** Every school with a public page: one row each, in the order the server gives them. */
export default function PublicSchoolsDirectory({ schools }) {
  const [query, setQuery] = useRememberedState("schools-directory:query", "");
  const [province, setProvince] = useState("");
  const [district, setDistrict] = useState("");
  const clear = () => { setQuery(""); setProvince(""); setDistrict(""); };

  const term = query.trim().toLowerCase();
  const inProvince = schools.filter((school) => !province || school.province === province);
  const matching = inProvince.filter((school) =>
    (!district || school.district === district)
    && (!term || [school.name, school.place, school.province, school.about].join(" ").toLowerCase().includes(term)));
  const [shown, more] = useShowMore(matching);

  if (schools.length === 0) return <EmptyState icon={School} title="No schools yet" />;
  return (
    <div className="space-y-3">
      {schools.length > FEW && (
        <ListSearch
          label="School name or place" search={query} onSearch={setQuery} onClear={clear}
          selects={[
            { name: "All provinces", value: province, onChange: (value) => { setProvince(value); setDistrict(""); }, options: namesOf(schools.map((school) => school.province)) },
            { name: "All districts", value: district, onChange: setDistrict, options: namesOf(inProvince.map((school) => school.district)) },
          ]}
        />
      )}
      {matching.length === 0
        ? <EmptyState title="No school found" action={<button type="button" onClick={clear} className="btn btn-secondary">Show all schools</button>} />
        : <ul className="list m-0 list-none divide-y divide-line p-0">{shown.map((school) => <SchoolRow key={school.id} school={school} />)}</ul>}
      {more}
    </div>
  );
}
