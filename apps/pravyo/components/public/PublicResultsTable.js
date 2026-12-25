"use client";

import { Trophy } from "lucide-react";
import PublicPeopleList from "@/components/public/PublicPeopleList";
import { isPrize } from "@/lib/events/certificates";
import { formatPlacement } from "@/lib/shared/displayFormat";

/** Who won and who took part, once the results of an event are public. */
export default function PublicResultsTable({ achievements = [], resultsPublished }) {
  return (
    <section id="results" className="card p-4">
      <h2 className="mb-2 inline-flex items-center gap-2 text-base font-semibold text-ink"><Trophy aria-hidden className="text-warning" /> Results</h2>
      {!resultsPublished || achievements.length === 0 ? <p className="text-sm text-muted">{resultsPublished ? "No public results." : "Not published yet."}</p> : (
        <PublicPeopleList
          searchLabel="Search name or school"
          filters={[{ name: "All placements", of: ({ placement }) => placement, text: formatPlacement }]}
          people={achievements.map((achievement) => ({
            id: achievement._id, name: achievement.studentName, placement: achievement.placement || "PARTICIPANT",
            prize: isPrize(achievement) ? formatPlacement(achievement.placement) : "",
            schoolId: achievement.schoolId, schoolName: achievement.schoolName, url: achievement.certificateUrl,
          }))}
        />
      )}
    </section>
  );
}
