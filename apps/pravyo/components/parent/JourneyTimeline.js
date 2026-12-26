"use client";

import Link from "next/link";
import { CircleCheck as FaCheckCircle } from "lucide-react";
import { useParentApp } from "./ParentAppContext";
import { formatParentDate } from "@/lib/parents/parentFormat";
import Glyph from "@/components/ui/Glyph";
import { academicYearInCalendar } from "@pravyo/core/nepaliDate";

/**
 * The child's Journey timeline (§5).
 *
 * A vertical rail with one node per milestone. Two things it must get right:
 *
 *  1. **School attribution survives a transfer** (§24). Each group header names
 *     the school, and any entry from a school other than the group's is
 *     labelled individually. A parent should be able to see at a glance that
 *     2025 happened at Orbit and 2026 at Green Village, with nothing rewritten.
 *
 *  2. **Certificates hang off achievements, not beside them.** The Journey has
 *     no separate certificate node — that would show the same milestone twice
 *     (§35). The certificate appears as a verified chip on the achievement that
 *     earned it.
 */
export default function JourneyTimeline({ groups }) {
  const { t, preferences } = useParentApp();

  if (!groups || groups.length === 0) return null;

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.key}>
          {/* Sticks just under the app header, whatever its height (one child,
              several children, simple mode); the shell measures it. */}
          <header className="sticky top-[var(--parent-header-h,0px)] z-10 -mx-1 mb-3 bg-canvas px-1 py-1.5">
            <h2 className="font-semibold text-ink">
              {group.yearStart != null
                ? academicYearInCalendar(group.yearStart, preferences.calendarPreference, t.locale) || group.label
                : group.label}
            </h2>
            {group.subLabel ? (
              <p className="text-xs font-medium text-muted">
                {group.subLabel}
              </p>
            ) : null}
          </header>

          <ol className="relative space-y-3 border-l border-line pl-5">
            {group.entries.map((entry) => (
              <JourneyNode
                key={entry.id}
                entry={entry}
                groupSchool={group.subLabel}
                calendar={preferences.calendarPreference}
                t={t}
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function JourneyNode({ entry, groupSchool, calendar, t }) {
  const { simpleMode } = useParentApp();

  // Only label the school when it differs from the group's, so a normal
  // timeline is not cluttered — but a cross-school entry is never ambiguous.
  const showSchool =
    entry.school?.name && entry.school.name !== groupSchool;

  return (
    <li className="relative">
      {/* Timeline node. The emoji carries the meaning; the ring is decoration. */}
      <span
        aria-hidden="true"
        className="absolute -left-[31px] flex h-8 w-8 items-center justify-center rounded-full bg-surface text-base"
      >
        <Glyph emoji={entry.emoji} />
      </span>

      <div className="card p-3">
        <p className="text-xs font-semibold text-muted">
          {formatParentDate(entry.date, { locale: t.locale, calendar, relative: false })}
        </p>

        <h3
          className={[
            "mt-0.5 font-semibold leading-snug text-ink",
            simpleMode ? "" : "",
          ].join(" ")}
        >
          {entry.titleKey ? t(entry.titleKey, { school: entry.school?.name }) : entry.title}
        </h3>

        {entry.placement && entry.type === "ACHIEVEMENT" ? (
          <p className="mt-0.5 text-sm font-semibold text-warning">
            {entry.placement}
            {entry.eventTitle ? `\u00a0· ${entry.eventTitle}` : ""}
          </p>
        ) : null}

        {entry.description && !simpleMode ? (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
            {entry.titleKey === "journey.joined" || entry.titleKey === "journey.transferred" ? t("journey.startedGrade", { grade: entry.grade }) : entry.description}
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {showSchool ? (
            <span className="badge badge-neutral font-medium">
              {entry.school.name}
            </span>
          ) : null}

          {entry.teacherReviewed ? (
            <span className="badge badge-brand font-medium">
              {t("child.teacherReviewed")}
            </span>
          ) : null}

          {/* Certificate chip, not a separate timeline node — see the note above. */}
          {entry.certificate ? (
            <Link
              href={entry.certificate.verifyPath || "/verify"}
              className="btn btn-soft btn-sm flex items-center gap-1 font-semibold"
            >
              <FaCheckCircle aria-hidden="true" className="h-3 w-3" />
              {t("child.verified")}
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}
