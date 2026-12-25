'use client';

/** Small parts the teacher's screens share. */

/** Title row of a section card, as on the school overview. */
export function CardHeading({ icon: Icon, title, description, action, iconClassName = 'text-brand-strong' }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action || (Icon && <Icon aria-hidden="true" className={`shrink-0 text-2xl ${iconClassName}`} />)}
    </div>
  );
}

export function Initials({ name, large = false }) {
  const letters = String(name || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'ST';
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-strong ${large ? 'h-12 w-12 text-sm' : 'h-9 w-9 text-xs'}`}>
      {letters}
    </span>
  );
}

/** Save rows as a CSV file — only what is already on the teacher's screen. */
export function downloadCsv(fileName, headers, rows) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
  // The BOM lets Excel read Nepali names correctly.
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
