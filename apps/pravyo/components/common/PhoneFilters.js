"use client";

import { useState } from "react";
import { ListFilter } from "lucide-react";

/**
 * Extra filters inside a flex or grid row. Below `lg` they sit behind one
 * "Filters" button, so the list starts near the top of a phone; from `lg` up
 * they are always shown. Keep the search box outside, always visible.
 *
 * `active`: how many of these filters are in use.
 */
export default function PhoneFilters({ active = 0, children, className = "" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`btn btn-secondary lg:hidden ${className}`}
      >
        <ListFilter aria-hidden /> {open ? "Hide filters" : "Filters"}
        {active > 0 && <span className="badge badge-brand">{active} on</span>}
      </button>
      <div className={`${open ? "contents" : "hidden"} lg:contents`}>{children}</div>
    </>
  );
}
