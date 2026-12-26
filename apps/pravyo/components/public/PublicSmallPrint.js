"use client";

import Link from "next/link";
import useIsFramed from "@/lib/client/useIsFramed";

const LINKS = [["Privacy", "/privacy"], ["Terms", "/terms"], ["Contact", "/contact"], ["Get the app", "/install"]];

/** Privacy, terms and contact. Not inside someone's own account: they would lead out of it. */
export default function PublicSmallPrint({ className = "" }) {
  if (useIsFramed()) return null;
  return (
    <footer className={className}>
      {LINKS.map(([name, href]) => <Link key={href} href={href} className="inline-flex min-h-10 items-center hover:text-brand-strong">{name}</Link>)}
    </footer>
  );
}
