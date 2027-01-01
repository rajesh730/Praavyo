"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { showMessage } from "@pravyo/ui/dialogs";

/** The ID to share. One tap copies it. */
export default function ProfileIdLine({ id }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showMessage({ title: "Copy this ID", value: id });
    }
  };
  const Icon = copied ? Check : Copy;
  return (
    <button type="button" onClick={copy} aria-label={`Copy ID ${id}`} className="mt-1 inline-flex min-h-10 items-center gap-2 text-muted hover:text-brand-strong">
      <span>ID: <strong className="font-semibold text-ink">{id}</strong></span>
      <Icon aria-hidden size={16} /><span role="status" className="text-sm">{copied ? "Copied" : ""}</span>
    </button>
  );
}
