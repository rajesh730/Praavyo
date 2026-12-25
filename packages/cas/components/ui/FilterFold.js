'use client';

import { useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';

/**
 * A screen's filters. On a phone they fold into one line that says what is
 * chosen ("Grade 5 · Science · First Terminal"); tapping it opens the fields.
 * From `sm` up the fields are always shown.
 *
 * `summary`: the chosen values, empty ones skipped. `startOpen`: open on a
 * phone until something has been chosen.
 */
export default function FilterFold({ summary = [], placeholder = 'Choose filters', startOpen = false, children, className = '' }) {
  const [choice, setOpen] = useState(null); // null = not touched yet
  const open = choice ?? startOpen;
  const text = summary.filter(Boolean).join('\u00a0· ');
  return (
    <section className={`card mb-[var(--section-gap)] p-0 sm:p-[var(--card-pad)] ${className}`}>
      <button
        type="button"
        className="flex min-h-12 w-full items-center gap-2.5 px-3.5 py-2.5 text-left sm:hidden"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={18} aria-hidden className="shrink-0 text-brand" />
        <span className="min-w-0 flex-1 text-sm font-semibold text-ink">{text || placeholder}</span>
        <ChevronDown size={18} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`${open ? 'border-t border-line p-3.5 max-sm:[&_label.mb-3]:mb-0 max-sm:[&>.grid]:gap-y-3 max-sm:[&>fieldset]:gap-y-3 sm:border-0 sm:p-0' : 'hidden sm:block'}`}>{children}</div>
    </section>
  );
}
