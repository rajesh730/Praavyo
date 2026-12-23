"use client";

import { useState } from "react";

const initialsOf = (name) => String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";

/** A person's photo in a circle, or their initials. */
export default function PersonPhoto({ name, url, size = 48, className = "" }) {
  const [failed, setFailed] = useState("");
  const box = { width: size, height: size };
  if (url && failed !== url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name || ""} style={box} decoding="async" onError={() => setFailed(url)} className={`shrink-0 rounded-full bg-surface-2 object-cover ${className}`} />;
  }
  return (
    <span aria-hidden style={{ ...box, fontSize: Math.round(size * 0.36) }} className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-strong ${className}`}>
      {initialsOf(name)}
    </span>
  );
}
