"use client";

import { useState } from "react";
import { X } from "lucide-react";

/** Photos in a grid. A tap opens one large; with onRemove each can also be deleted. */
export default function PhotoGallery({ photos = [], name, onRemove, disabled = false }) {
  const [open, setOpen] = useState("");
  if (photos.length === 0) return null;
  return (
    <>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
        {photos.map((url, at) => (
          <li key={url} className="relative">
            <button type="button" onClick={() => setOpen(url)} aria-label={`Open photo ${at + 1}`} className="block w-full overflow-hidden rounded-control border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" loading="lazy" decoding="async" className="aspect-square w-full bg-surface-2 object-cover" />
            </button>
            {onRemove && <button type="button" disabled={disabled} onClick={() => onRemove(url)} aria-label={`Delete photo ${at + 1}`} className="btn-icon btn-secondary btn-sm absolute right-2 top-2"><X aria-hidden /></button>}
          </li>
        ))}
      </ul>
      {open && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={`Photo of ${name}`} onClick={() => setOpen("")} onKeyDown={(event) => event.key === "Escape" && setOpen("")}>
          <div className="modal-panel" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex justify-end"><button type="button" autoFocus onClick={() => setOpen("")} className="btn-icon btn-ghost btn-sm" aria-label="Close"><X aria-hidden /></button></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open} alt="" className="mx-auto max-h-[70dvh] max-w-full object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
