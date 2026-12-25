"use client";

import { useState } from "react";
import { Check as FaCheck, Share2 as FaShareAlt } from "lucide-react";
import { copyLink } from "@/lib/client/copyLink";

export default function PublicShareButton({ href, label = "Share", className = "" }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    if (!(await copyLink(href))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button type="button" onClick={handleShare} className={className} aria-live="polite">
      {copied ? <FaCheck /> : <FaShareAlt />}
      {copied ? "Link copied" : label}
    </button>
  );
}
