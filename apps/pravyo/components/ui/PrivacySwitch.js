"use client";

import { Globe2, LockKeyhole } from "lucide-react";

const CHOICES = [["PRIVATE", LockKeyhole], ["PUBLIC", Globe2]];

/** Private or public: the same two buttons wherever something can be shared. */
export default function PrivacySwitch({
  value,
  onChange,
  label = "Who can see it?",
  privateLabel = "Only me",
  publicLabel = "Everyone with the link",
  disabled = false,
}) {
  const labels = { PRIVATE: privateLabel, PUBLIC: publicLabel };
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {CHOICES.map(([choice, Icon]) => (
          <button
            key={choice}
            type="button"
            aria-pressed={value === choice}
            onClick={() => onChange(choice)}
            className={`flex min-h-12 items-center justify-center gap-2 rounded-control border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              value === choice ? "border-brand bg-brand-soft text-brand-strong" : "border-line-strong bg-surface text-body hover:bg-surface-2"
            }`}
          >
            <Icon aria-hidden size={17} className="shrink-0" /> {labels[choice]}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
