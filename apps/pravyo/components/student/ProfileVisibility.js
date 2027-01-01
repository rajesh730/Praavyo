"use client";

import { Eye, EyeOff, Globe2, LockKeyhole, UsersRound } from "lucide-react";

const CHOICES = [
  ["PRAAVYO", UsersRound, "Everyone on Praavyo", "Students, teachers, schools and approved organisations, after they sign in"],
  ["PUBLIC", Globe2, "The whole internet", "Also Google, and people without an account"],
  ["PRIVATE", LockKeyhole, "Only me", "Your school still sees its own records"],
];
export const VISIBILITY_NAMES = Object.fromEntries(CHOICES.map(([key, icon, name]) => [key, { icon, name }]));

const SHOWN = ["Name, picture, grade and school", "About me and my direction", "Certificates and prizes", "Projects, skills and published writing", "Roles and recommendations"];
const HIDDEN = ["Marks, results and attendance", "Phone, email and address", "Roll number and IEMIS number", "Your parents' details", "Writing that is not published"];

/** Who can see the profile: three answers, one choice for the whole page. */
export function VisibilityChoices({ value, internet, alone = false, disabled, onChange }) {
  const asked = internet === "ASKED" && value !== "PUBLIC";
  const needsParent = value === "PUBLIC" && !alone && internet !== "YES";
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="label">Who can see my profile?</legend>
      <div className="list">
        {CHOICES.map(([key, Icon, name, about]) => (
          <label key={key} className="list-row cursor-pointer">
            <Icon aria-hidden size={20} className="shrink-0" />
            <span className="min-w-0 flex-1"><span className="block font-medium text-ink">{name}</span><span className="block text-sm text-muted">{about}</span></span>
            <input type="radio" name="profile-visibility" value={key} checked={value === key} onChange={() => onChange(key)} className="h-5 w-5 shrink-0 accent-[var(--color-brand)]" />
          </label>
        ))}
      </div>
      {asked && <p className="mt-2 text-sm font-medium text-ink">You asked your parent about the whole internet. Until they say yes, only people on Praavyo see it.</p>}
      {needsParent && <p className="mt-2 text-sm text-muted">Your parent says yes first, in their own Praavyo account.</p>}
      {internet === "NO" && value !== "PUBLIC" && <p className="mt-2 text-sm text-muted">Your parent said no to the whole internet. Talk together before you ask again.</p>}
    </fieldset>
  );
}

const Facts = ({ title, rows, icon: Icon, look }) => (
  <div>
    <h3 className="mb-1 font-semibold text-ink">{title}</h3>
    <ul className="m-0 list-none p-0">{rows.map((row) => <li key={row} className="flex gap-2 py-1 text-sm text-body"><Icon aria-hidden size={16} className={`mt-0.5 shrink-0 ${look}`} />{row}</li>)}</ul>
  </div>
);

export function WhatPeopleSee() {
  return (
    <div className="grid gap-4 rounded-control bg-surface-2 p-4 sm:grid-cols-2">
      <Facts title="People see" rows={SHOWN} icon={Eye} look="text-success" />
      <Facts title="Always hidden" rows={HIDDEN} icon={EyeOff} look="text-muted" />
    </div>
  );
}
