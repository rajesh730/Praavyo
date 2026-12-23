"use client";

import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";

const PERMISSION_LABELS = {
  canViewPortfolio: "See results and progress",
  canReceiveNotices: "Receive notices",
  canRegisterEvents: "Register for events",
  canGiveConsent: "Give permission",
  canMessageSchool: "Message the school",
};

/**
 * What one guardian may do for one child. Every new guardian starts with the
 * usual access, so the buttons stay closed: changing them is the rare case.
 */
export default function GuardianAccess({ permissions, onChange, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">
          <SlidersHorizontal aria-hidden size={15} /> Change access
          <ChevronDown aria-hidden size={15} className={open ? "rotate-180" : ""} />
        </button>
        {!permissions.canViewPortfolio && <span className="badge badge-warning text-xs">Cannot see results</span>}
      </div>
      {open && (
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(PERMISSION_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ [key]: !permissions[key] })}
              aria-pressed={Boolean(permissions[key])}
              className={`btn btn-secondary btn-sm font-semibold transition-colors ${permissions[key] ? "border-success-line bg-success-soft text-success" : "border-line bg-surface text-muted"}`}
            >
              {permissions[key] ? "✓ " : "○ "}{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
