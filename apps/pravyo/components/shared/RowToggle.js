"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * Opens one row of a `phone-rows` table on phones (globals.css): the row shows
 * its first cell, and the rest of the cells after a tap. It covers the whole
 * first cell, so the entire row is the touch target. Hidden on desktop.
 */
export default function RowToggle({ label }) {
  const [open, setOpen] = useState(false);
  const toggle = (event) => {
    event.currentTarget.closest("tr").dataset.open = String(!open);
    setOpen(!open);
  };
  return (
    <button type="button" className="row-toggle" onClick={toggle} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} details of ${label}`}>
      <ChevronDown aria-hidden="true" />
    </button>
  );
}
