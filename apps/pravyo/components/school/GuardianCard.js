"use client";

import { Ban, Eye, LockOpen, Pencil, RotateCw, UserMinus } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import GuardianAccess from "./GuardianAccess";

/** How far a parent got with their card. The same words as in the list of students. */
const ACCESS_STATES = {
  NOT_CREATED: { label: "No card yet", badge: "badge-neutral" },
  PENDING_ACTIVATION: { label: "Card not used", badge: "badge-warning" },
  ACTIVATED: { label: "Connected", badge: "badge-success" },
  LOCKED: { label: "Locked", badge: "badge-danger" },
  REVOKED: { label: "Access turned off", badge: "badge-danger" },
};

export function relationshipLabel(value) {
  return String(value || "Guardian").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

/** What a school seldom needs, behind the three dots. */
export function guardianOptions({ guardian, access, firstName, onDo }) {
  const hasCard = access && access.accessState !== "NOT_CREATED";
  const isOff = access?.accessState === "REVOKED";
  return [
    access && { label: guardian.phone || guardian.email ? "Edit contact details" : "Add contact details", icon: Pencil, onSelect: () => onDo("contact") },
    { label: "Assisted view", icon: Eye, onSelect: () => onDo("assist") },
    hasCard && !isOff && { label: "Reset Parent ID", icon: RotateCw, onSelect: () => onDo("reset") },
    hasCard && !isOff && { label: "Turn off app access", icon: Ban, danger: true, onSelect: () => onDo("off") },
    { label: `Remove from ${firstName}`, icon: UserMinus, danger: true, onSelect: () => onDo("remove") },
  ];
}

/**
 * One parent or guardian of one student. `access`: their card and sign-in
 * state, or null while it is loading. `onDo(action, details)`: what was tapped.
 */
export default function GuardianCard({ guardian, studentName, access, error = "", busy = false, onDo, children }) {
  const firstName = studentName.split(" ")[0];
  const relationship = relationshipLabel(guardian.relationshipType);

  if (guardian.status !== "ACTIVE") {
    return (
      <li className="card flex items-center gap-3 bg-surface-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-muted">{guardian.name}</p>
          <p className="text-xs text-muted">{relationship}&nbsp;· Removed from {firstName}</p>
        </div>
        <button type="button" onClick={() => onDo("restore")} className="btn btn-secondary btn-sm">Restore</button>
      </li>
    );
  }

  const state = access && (ACCESS_STATES[access.accessState] || ACCESS_STATES.NOT_CREATED);
  const isOff = access?.accessState === "REVOKED";

  return (
    <li className="card p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">
            {guardian.name}
            {guardian.isPrimaryGuardian && <span className="badge badge-brand">Primary</span>}
          </p>
          <p className="break-words text-xs text-muted">{[relationship, guardian.phone, guardian.email].filter(Boolean).join("\u00a0· ")}</p>
        </div>
        <OptionsMenu label={`Options for ${guardian.name}`} title={guardian.name} options={guardianOptions({ guardian, access, firstName, onDo })} />
      </div>

      {access ? (
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`badge ${state.badge}`}>{state.label}</span>
          {access.parentIdentifier && <code className="text-xs text-muted">{access.parentIdentifier}</code>}
        </p>
      ) : !error && <span className="skeleton mt-2 block h-6 w-40" />}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}

      <div className="mt-3 flex flex-wrap gap-2">
        {isOff && (
          <button type="button" disabled={busy} onClick={() => onDo("on")} className="btn btn-primary btn-sm max-sm:flex-1"><LockOpen aria-hidden /> Turn access on</button>
        )}
        {access && !isOff && (
          <button type="button" disabled={busy} onClick={() => onDo("card")} className="btn btn-primary btn-sm max-sm:flex-1">
            {access.accessState === "NOT_CREATED" ? "Create access card" : "Show card"}
          </button>
        )}
        <button type="button" onClick={() => onDo("message")} className="btn btn-secondary btn-sm max-sm:flex-1">Message</button>
      </div>

      <GuardianAccess permissions={guardian.permissions} onChange={(change) => onDo("change", change)} />
      {children}
    </li>
  );
}
