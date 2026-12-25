'use client';

import Link from 'next/link';
import { Download, Pencil, Printer } from 'lucide-react';

const Print = ({ href, className, children }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={`btn btn-secondary ${className}`}><Printer aria-hidden /> {children}</a>
);

/** For all the published cards that match the filters: print them, or save them as one PDF. */
export function AllCardsButtons({ count, printHref, preparing, busy, onDownload, t }) {
  if (!count) return null;
  return (
    <>
      <Print href={printHref} className="">{t(`Print (${count})`, `प्रिन्ट (${count})`)}</Print>
      <button type="button" disabled={busy} onClick={onDownload} className="btn btn-secondary">
        <Download aria-hidden /> {preparing ? t('Preparing PDF…', 'PDF तयार हुँदैछ…') : t(`Download (${count})`, `डाउनलोड (${count})`)}
      </button>
    </>
  );
}

// Three equal buttons in one row on a phone: words only, so they fit in Nepali too.
const SHARED = 'max-sm:flex-1 max-sm:px-2 max-sm:[&_svg]:hidden';

/** Above one published card: whose it is, and what can be done with it. */
export function CardBar({ name, correctHref, printHref, preparing, busy, onDownload, t }) {
  return (
    <div className="cas-print-hide mx-auto mb-2 flex max-w-[210mm] flex-wrap items-center justify-between gap-2">
      <p className="min-w-0 flex-1 basis-48 break-words text-sm font-semibold text-ink">{name}</p>
      <div className="flex gap-2 max-sm:w-full">
        {correctHref && <Link href={correctHref} className={`btn btn-secondary ${SHARED}`}><Pencil aria-hidden /> {t('Correct', 'सच्याउनुहोस्')}</Link>}
        <Print href={printHref} className={SHARED}>{t('Print', 'प्रिन्ट')}</Print>
        <button type="button" disabled={busy} onClick={onDownload} className={`btn btn-secondary ${SHARED}`}>
          <Download aria-hidden /> {preparing ? t('Preparing…', 'तयार हुँदैछ…') : t('Download', 'डाउनलोड')}
        </button>
      </div>
    </div>
  );
}
