"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import FilmScreen, { ROUND } from "@/components/desk/FilmScreen";

/** A Praavyo Desk film over the whole page. `audio`: made in the tap that opened it. */
export default function FilmPlayer({ title, onClose, ...film }) {
  const close = useRef(null);
  useEffect(() => {
    const page = document.documentElement;
    const scroll = page.style.overflow;
    page.style.overflow = "hidden";
    close.current?.focus();
    return () => { page.style.overflow = scroll; };
  }, []);
  useEffect(() => {
    const onKey = (event) => {
      if (!["Escape", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.stopPropagation(); // Not for what lies under this film.
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[100] bg-black">
      <div className="relative mx-auto h-full w-full max-w-[56.25dvh]">
        <FilmScreen {...film} title={title} after={["Done", onClose]}>
          <button ref={close} type="button" onClick={onClose} aria-label="Close" className={ROUND}><X aria-hidden /></button>
        </FilmScreen>
      </div>
    </div>,
    document.body
  );
}
