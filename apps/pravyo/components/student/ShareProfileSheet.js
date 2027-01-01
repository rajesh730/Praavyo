"use client";

import { useEffect, useState } from "react";
import { Link2, MessageCircle } from "lucide-react";
import Modal from "@/components/shared/Modal";
import { copyLink } from "@/lib/client/copyLink";
import { cardQrSvg } from "@/lib/shared/cardQr";

/** The link of the student's profile, and a code to show on a phone or print. */
export default function ShareProfileSheet({ path, name, everyone, onClose }) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    cardQrSvg(new URL(path, window.location.origin).toString()).then((svg) => live && setCode(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`), () => {});
    return () => { live = false; };
  }, [path]);

  const send = async () => {
    const url = new URL(path, window.location.origin).toString();
    const text = `${name} on Praavyo`;
    try {
      if (navigator.share) return await navigator.share({ title: text, url });
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, "_blank", "noopener,noreferrer");
    } catch { /* They closed the phone's own list. */ }
    return undefined;
  };

  return (
    <Modal title="Share my profile" size="sm" onClose={onClose}>
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, not a file. */}
        {code ? <img src={code} alt="Code that opens my profile" className="mx-auto h-44 w-44" /> : <span className="mx-auto block h-44 w-44 rounded-control bg-surface-2" />}
        <p className="mt-1 text-sm text-muted">Point a phone camera here to open your profile.</p>
      </div>
      <div className="mt-4 grid gap-2">
        <button type="button" className="btn btn-primary inline-flex items-center justify-center gap-2" onClick={async () => setCopied(await copyLink(path))}><Link2 aria-hidden size={17} /> <span aria-live="polite">{copied ? "Link copied" : "Copy my link"}</span></button>
        <button type="button" className="btn btn-secondary inline-flex items-center justify-center gap-2" onClick={send}><MessageCircle aria-hidden size={17} /> Send by WhatsApp or Viber</button>
      </div>
      {!everyone && <p className="mt-3 text-sm text-muted">People sign in to Praavyo first, then your profile opens.</p>}
    </Modal>
  );
}
