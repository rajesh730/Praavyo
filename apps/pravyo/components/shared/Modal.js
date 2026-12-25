import { useEffect, useRef } from "react";
import { X } from "lucide-react";

const WIDTH = { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl", xl: "sm:max-w-4xl" };

/**
 * The box a screen opens over itself: in the middle on a computer, from the
 * bottom on a phone, where the thumb is.
 *
 * `about`: one line under the title. `actions`: buttons beside Close.
 * `footer`: what can be done, always in view below the content.
 * `bare`: the content has its own heading and way out (the event form).
 * `keepOpen`: Escape does not close it, because typed work would be lost.
 */
export default function Modal({ isOpen = true, onClose, title, about, actions, footer, size = "xl", bare = false, keepOpen = bare, children }) {
  const overlay = useRef(null);

  useEffect(() => {
    if (!isOpen || keepOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      // A question asked on top of this box is closed first.
      const boxes = document.querySelectorAll(".modal-overlay");
      if (boxes[boxes.length - 1] === overlay.current) onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, keepOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div ref={overlay} className="modal-overlay" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <div className={`modal-sheet flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-card bg-surface shadow-pop max-sm:max-h-[92dvh] max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] ${WIDTH[size]}`}>
        {!bare && (
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
            <div className="min-w-0 pt-1">
              <h2 className="text-base [overflow-wrap:anywhere]">{title}</h2>
              {about && <p className="mt-0.5 text-sm text-muted">{about}</p>}
            </div>
            <div className="-mr-1.5 flex shrink-0 items-center gap-1">
              {actions}
              <button type="button" onClick={onClose} className="btn-icon btn-ghost btn-sm" aria-label="Close"><X aria-hidden /></button>
            </div>
          </div>
        )}
        <div className={`min-h-0 overflow-y-auto overscroll-contain ${bare ? "" : "p-4 sm:p-5"}`}>{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-6 gap-y-2 border-t border-line px-4 py-3 text-sm font-semibold text-ink sm:px-5">{footer}</div>
        )}
      </div>
    </div>
  );
}
