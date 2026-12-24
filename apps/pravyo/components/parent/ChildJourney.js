"use client";

import { useCallback, useEffect, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import {
  useParentApp,
  useParentFetch,
} from "@/components/parent/ParentAppContext";
import JourneyTimeline from "@/components/parent/JourneyTimeline";
import ParentEmptyState from "@/components/parent/ParentEmptyState";

/**
 * The Journey tab of My Child (§5): everything in order, by year, grade or
 * school. Prizes, writing and certificates have their own tabs beside it.
 *
 * Grouping happens server-side and the result is paginated, so a child with a
 * long history does not ship their whole record to the phone (§22). "Load more"
 * appends rather than replacing, keeping scroll position.
 */

const GROUPS = [
  { key: "YEAR", labelKey: "journey.groupByYear" },
  { key: "GRADE", labelKey: "journey.groupByGrade" },
  { key: "SCHOOL", labelKey: "journey.groupBySchool" },
];

export default function ChildJourney() {
  const { t, selectedChildId, selectedChild } = useParentApp();
  const parentFetch = useParentFetch();

  const [groupBy, setGroupBy] = useRememberedState("parent-journey:group", "YEAR");
  const [state, setState] = useState({
    loading: true,
    error: "",
    data: null,
    page: 1,
  });

  const load = useCallback(
    async (nextPage = 1, append = false) => {
      if (!selectedChildId) return;
      try {
        setState((prev) => ({ ...prev, loading: true, error: "" }));
        const data = await parentFetch(
          `/api/parent/journey?groupBy=${groupBy}&page=${nextPage}`
        );

        setState((prev) => ({
          loading: false,
          error: "",
          page: nextPage,
          data:
            append && prev.data
              ? { ...data, groups: mergeGroups(prev.data.groups, data.groups) }
              : data,
        }));
      } catch (err) {
        setState((prev) => ({ ...prev, loading: false, error: err.message }));
      }
    },
    [parentFetch, groupBy, selectedChildId]
  );

  // Changing child or grouping resets to page 1.
  useEffect(() => {
    load(1, false);
  }, [load]);

  if (!selectedChildId) return null;

  const data = state.data;
  const hasEntries = (data?.groups || []).some((g) => g.entries.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-xs text-muted">
          {t("journey.groupBy")}
        </span>
        <div role="radiogroup" aria-label={t("journey.groupBy")} className="tabs">
          {GROUPS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              role="radio"
              aria-checked={groupBy === entry.key}
              onClick={() => setGroupBy(entry.key)}
              className={`tab ${groupBy === entry.key ? "is-active" : ""}`}
            >
              {t(entry.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {state.loading && !data ? (
        <TimelineSkeleton />
      ) : state.error ? (
        <ParentEmptyState
          emoji="⚠️"
          tone="neutral"
          title={t("common.somethingWrong")}
          action={
            <button type="button" onClick={() => load(1, false)} className="btn btn-primary">
              {t("common.retry")}
            </button>
          }
        />
      ) : !hasEntries ? (
        <ParentEmptyState
          emoji="🌱"
          tone="neutral"
          title={t("journey.empty", { name: selectedChild?.name || "" })}
        />
      ) : (
        <>
          <JourneyTimeline groups={data.groups} />

          {data.pagination?.hasNextPage ? (
            <button
              type="button"
              onClick={() => load(state.page + 1, true)}
              disabled={state.loading}
              className="btn btn-secondary w-full"
            >
              {state.loading ? t("common.loading") : t("journey.loadMore")}
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * Merge a newly-fetched page into the groups already on screen.
 * Groups are keyed, so an entry landing in an existing year appends to it
 * rather than creating a duplicate heading.
 */
function mergeGroups(previous = [], next = []) {
  const byKey = new Map(previous.map((group) => [group.key, { ...group }]));

  next.forEach((group) => {
    const existing = byKey.get(group.key);
    if (existing) {
      existing.entries = [...existing.entries, ...group.entries];
    } else {
      byKey.set(group.key, { ...group });
    }
  });

  return Array.from(byKey.values());
}

function TimelineSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="h-24 animate-pulse rounded-card bg-surface-2" />
      ))}
    </div>
  );
}
