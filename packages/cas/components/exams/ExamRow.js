'use client';

import Link from 'next/link';
import { ChevronDown, Lock, Send } from 'lucide-react';
import OptionsMenu from '@pravyo/ui/optionsMenu';
import { Badge, Button } from '../ui/Kit.js';

/**
 * One exam in Manage Exams, for CAS and for the internal exam: its name, the
 * facts about it in one line, and two buttons. The rest is behind the three dots.
 *
 * `toggle`: { label, icon, open, onToggle, controls }, the button that opens
 * the exam's details under the row.
 */
export default function ExamRow({ name, facts = '', warning = null, badges = null, publishHref = '', toggle, options, t }) {
  const ToggleIcon = toggle?.icon;
  return (
    <div className="lg:flex lg:items-start lg:gap-4">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold text-ink">{name}</h3>
          {facts && <p className="mt-0.5 text-sm text-muted">{facts}</p>}
          {warning && <p className="mt-0.5 text-sm text-warning">{warning}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden">{badges}</div>
        </div>
        {options && (
          <span className="-mr-2 -mt-2.5 lg:order-last">
            <OptionsMenu label={t(`Options for ${name}`, `${name} का विकल्प`)} title={name} options={options} />
          </span>
        )}
      </div>
      <div className="mt-3 flex shrink-0 flex-wrap gap-2 max-sm:[&>*]:flex-1 lg:mt-0">
        {publishHref && (
          <Link href={publishHref} className="btn btn-primary">
            <Send aria-hidden />{t('Publish results', 'नतिजा प्रकाशन')}
          </Link>
        )}
        {toggle && (
          <Button variant="secondary" aria-expanded={toggle.open} aria-controls={toggle.controls} onClick={toggle.onToggle}>
            <ToggleIcon aria-hidden className="max-sm:hidden" />{toggle.label}
            <ChevronDown aria-hidden className={`transition-transform ${toggle.open ? 'rotate-180' : ''}`} />
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Whether the results of the chosen grade are out. A grade is published
 * whole, so only students who joined later (`waiting`) can be left over.
 */
export function PublishedBadge({ waiting = 0, t }) {
  return waiting > 0
    ? <Badge tone="warning"><Lock aria-hidden size={12} /> {t(`${waiting} new student${waiting === 1 ? '' : 's'} to publish`, `${waiting} नयाँ विद्यार्थी बाँकी`)}</Badge>
    : <Badge tone="neutral"><Lock aria-hidden size={12} /> {t('Published, marks locked', 'प्रकाशित, अङ्क लक')}</Badge>;
}
