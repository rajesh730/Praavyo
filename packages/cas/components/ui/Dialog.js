'use client';

import { useId } from 'react';

/** A question over the page: a panel in the middle, or a bottom sheet on a phone. */
export default function Dialog({ title, wide = false, children }) {
  const id = useId();
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className={`modal-panel ${wide ? 'max-w-2xl' : ''}`}>
        <h2 id={id} className="text-lg font-semibold text-ink">{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** Its buttons, last one the main one: side by side, or on a phone with the main one on top. */
export function DialogButtons({ children }) {
  return <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>;
}

/** The tick that has to be set before the main button works. */
export function DialogTick({ checked, onChange, children }) {
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-ink">
      <input type="checkbox" className="mt-0.5" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {children}
    </label>
  );
}
