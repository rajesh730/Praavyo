"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { EllipsisVertical, X } from "lucide-react";
import useIsPhone from "./useIsPhone";

const EDGE = 8;
const GAP = 4;

/** Where a menu stands: under its button, or above it when there is more room there. */
export function menuPlace(button, menuHeight, screen) {
  const below = screen.height - button.bottom - GAP - EDGE;
  const above = button.top - GAP - EDGE;
  const upwards = menuHeight > below && above > below;
  return {
    right: Math.max(EDGE, screen.width - button.right),
    maxHeight: upwards ? above : below,
    ...(upwards ? { bottom: screen.height - button.top + GAP } : { top: button.bottom + GAP }),
  };
}

/**
 * The options themselves. Empty places in `options` (null, false) are left
 * out. One with an `href` opens that screen, so it is drawn as a link.
 */
export function OptionsList({ options = [], note = "", onPick = () => {} }) {
  return (
    <>
      {options.filter(Boolean).map(({ label, icon: Icon, onSelect, href, danger = false, disabled = false }) => {
        const Tag = href ? Link : "button";
        return (
          <Tag key={label} {...(href ? { href } : { type: "button", disabled })} role="menuitem" onClick={() => onPick(onSelect)} className={`option ${danger ? "is-danger" : ""}`}>
            {Icon && <Icon aria-hidden="true" />}
            <span>{label}</span>
          </Tag>
        );
      })}
      {note && <p className="option-note">{note}</p>}
    </>
  );
}

/**
 * What can be done with one thing, behind one button.
 *
 * On a phone the options are a sheet from the bottom of the screen, above the
 * tab bar; on a computer a small menu by the button. Both are drawn on the
 * page itself, so no card, list or bar can hide some of them.
 *
 *   <OptionsMenu label="Writing options" title={writing.title} options={[
 *     { label: "Read", icon: Eye, onSelect: read },
 *     canDelete && { label: "Delete", icon: Trash2, onSelect: remove, danger: true },
 *   ]} />
 *
 * `children` replaces the three dots, for a button with a name.
 */
export default function OptionsMenu({ label, title = "", options, note = "", disabled = false, className = "btn-icon btn-ghost", closeLabel = "Close", children }) {
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const close = () => setOpen(false);
  const pick = (action) => {
    setOpen(false);
    action?.();
  };

  useLayoutEffect(() => {
    if (!open || isPhone) return;
    setPlace(menuPlace(buttonRef.current.getBoundingClientRect(), menuRef.current.scrollHeight, { width: window.innerWidth, height: window.innerHeight }));
  }, [open, isPhone]);

  useEffect(() => {
    if (!open) return undefined;
    const button = buttonRef.current;
    const items = () => [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') || [])];
    items()[0]?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        button?.focus();
        return;
      }
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const list = items();
      list[(list.indexOf(document.activeElement) + step + list.length) % list.length]?.focus();
    };
    const onPress = (event) => {
      if (!menuRef.current?.contains(event.target) && !button?.contains(event.target)) setOpen(false);
    };
    // The small menu stands beside its button, so it goes when the page moves.
    const onMove = (event) => {
      if (!isPhone && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPress);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPress);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, isPhone]);

  const list = <OptionsList options={options} note={note} onPick={pick} />;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className={className}
        aria-label={children ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
      >
        {children || <EllipsisVertical aria-hidden="true" />}
      </button>
      {open && createPortal(
        isPhone ? (
          <div className="modal-overlay cas-print-hide">
            <div ref={menuRef} id={menuId} role="menu" aria-label={label} className="modal-panel options-sheet">
              <div className="options-head">
                <p>{title || label}</p>
                <button type="button" onClick={close} className="btn-icon btn-ghost btn-sm" aria-label={closeLabel}><X aria-hidden="true" /></button>
              </div>
              {list}
            </div>
          </div>
        ) : (
          <div ref={menuRef} id={menuId} role="menu" aria-label={label} className="options-menu cas-print-hide" style={place || { visibility: "hidden", top: 0, right: 0 }}>
            {list}
          </div>
        ),
        document.body,
      )}
    </>
  );
}
