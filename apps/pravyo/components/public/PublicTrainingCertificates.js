"use client";

import { BadgeCheck } from "lucide-react";
import PublicPeopleList from "@/components/public/PublicPeopleList";

/** Every certificate of a public training. */
export default function PublicTrainingCertificates({ certificates = [] }) {
  if (certificates.length === 0) return null;
  const nameOf = new Map(certificates.map(({ schoolId, schoolName }) => [schoolId, schoolName]));
  // The only school that took part is named just above this list.
  const oneSchool = nameOf.size === 1;
  return (
    <section id="certificates" className="card p-4">
      <h2 className="mb-2 inline-flex items-center gap-2 text-base font-semibold text-ink"><BadgeCheck aria-hidden className="text-success" /> Certificates</h2>
      <PublicPeopleList
        oneSchool={oneSchool}
        searchLabel={oneSchool ? "Search name" : "Search name or school"}
        filters={[
          { name: "All schools", of: ({ schoolId }) => schoolId, text: (id) => nameOf.get(id) },
          { name: "All grades", of: ({ grade }) => grade },
        ]}
        people={certificates.map(({ code, ...person }) => ({ ...person, find: code }))}
      />
    </section>
  );
}
