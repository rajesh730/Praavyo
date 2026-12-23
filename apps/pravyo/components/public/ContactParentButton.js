"use client";

import { useState } from "react";
import Link from "next/link";
import { Phone } from "lucide-react";
import { readJson } from "@/lib/client/readJson";

/** A student's public page: an organiser opens the parent's number and calls. */
export default function ContactParentButton({ studentId }) {
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [signIn, setSignIn] = useState(false);
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/students/${studentId}/parent-contact`, { cache: "no-store" });
      const payload = await readJson(response);
      if (response.ok) setPhone(payload.data.parentPhone);
      else if (response.status === 401) setSignIn(true);
      else setMessage(payload.message || "The number could not be loaded. Try again.");
    } catch (reason) {
      setMessage(reason.message);
    } finally {
      setBusy(false);
    }
  };

  if (phone) {
    return <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="btn btn-primary btn-sm inline-flex items-center gap-2"><Phone aria-hidden size={15} /> Parent: {phone}</a>;
  }
  if (signIn) {
    return <p className="text-sm text-muted">Approved organisers can see the parent&apos;s number. <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link></p>;
  }
  return (
    <div>
      <button type="button" onClick={open} disabled={busy} className="btn btn-primary btn-sm inline-flex items-center gap-2"><Phone aria-hidden size={15} /> Contact parent</button>
      {message && <p role="alert" className="mt-2 text-sm text-danger">{message}</p>}
    </div>
  );
}
