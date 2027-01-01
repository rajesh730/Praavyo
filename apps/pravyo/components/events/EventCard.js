"use client";

import Link from "next/link";
import DateTile from "@/components/common/DateTile";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { cleanPlace, eventTimeText } from "@/lib/events/eventWhen";

/**
 * One event in a list, the same for every user: its date, then its name, when
 * and where, and one label for where it stands. What can be done comes last:
 * the main button, and the rest behind "More".
 *
 * `status`: { label, tone } (lib/events/eventBadge.js). `details`: short words
 * beside it. `children`: what else this user needs. `footer`: a line across
 * the bottom of the card.
 */
export default function EventCard({ event, href, logo, by, status, details = [], action, options = [], optionsNote = "", children, footer }) {
  const when = [eventTimeText(event), cleanPlace(event.location)].filter(Boolean).join("\u00a0· ");
  const more = options.filter(Boolean);
  return (
    <article className="card overflow-hidden">
      <div className="p-3.5 sm:p-4 lg:flex lg:items-start lg:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex gap-3 sm:gap-4">
            {event.date && <DateTile value={event.date} />}
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-base leading-snug">
                {href ? <Link href={href} className="text-ink hover:text-brand-strong">{event.title}</Link> : event.title}
              </h3>
              {by && <div className="mt-0.5 text-sm text-muted">{by}</div>}
              {when && <p className="mt-0.5 break-words text-sm text-body">{when}</p>}
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <span className={`badge badge-${status.tone}`}>{status.label}</span>
                {details.filter(Boolean).join("\u00a0· ")}
              </p>
            </div>
            {logo && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-control border border-line bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo} alt="" className="h-full w-full object-contain p-1" />
              </span>
            )}
          </div>
          {children && <div className="mt-2.5 space-y-1 text-sm text-body">{children}</div>}
        </div>
        {(action || more.length > 0) && (
          <div className="mt-3 flex gap-2 max-lg:[&>.btn]:flex-1 lg:mt-0">
            {action}
            {more.length > 0 && <OptionsMenu label={`More for ${event.title}`} title={event.title} options={more} note={optionsNote} className="btn-icon btn-secondary" />}
          </div>
        )}
      </div>
      {footer}
    </article>
  );
}
