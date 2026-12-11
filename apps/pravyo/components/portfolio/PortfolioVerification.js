"use client";

import { useState } from "react";
import { BadgeCheck, Mail, UserCheck } from "lucide-react";
import Input from "@/components/ui/Input";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatDate } from "@/lib/nepaliDate";

async function send(url, options) {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || "Something went wrong. Try again.");
  return payload;
}

/**
 * The verification line under a portfolio entry, and the way to ask for one.
 * Students can ask a teacher of a school they studied at, or the organisation
 * by email; teachers ask the organisation by email.
 */
export default function PortfolioVerification({ entry, role = "STUDENT", onChanged }) {
  const { calendar } = useCalendarPreference();
  const verification = entry.verification || {};
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState(role === "STUDENT" ? "TEACHER" : "ISSUER_EMAIL");
  const [teachers, setTeachers] = useState(null);
  const [choice, setChoice] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadTeachers = async () => {
    if (teachers) return;
    try {
      const payload = await send("/api/portfolio/verifiers", { cache: "no-store" });
      setTeachers(payload.data?.teachers || []);
    } catch (reason) {
      setTeachers([]);
      setError(reason.message);
    }
  };

  const start = () => {
    setOpen(true);
    setError("");
    if (role === "STUDENT") loadTeachers();
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const [teacherId, schoolId] = choice.split("|");
      const body = method === "TEACHER" ? { method, teacherId, schoolId } : { method, email, name };
      await send(`/api/portfolio/${entry.id}/verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      setOpen(false);
      await onChanged?.();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    setError("");
    try {
      await send(`/api/portfolio/${entry.id}/verification`, { method: "DELETE" });
      await onChanged?.();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  if (verification.status === "VERIFIED") {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-success">
        <BadgeCheck aria-hidden size={14} />
        Verified by {verification.decidedByName || "the issuer"}
        {verification.decidedAt ? ` · ${formatDate(verification.decidedAt, calendar)}` : ""}
      </p>
    );
  }

  const asked = verification.method === "TEACHER"
    ? [verification.teacherName, verification.schoolName].filter(Boolean).join(", ")
    : [verification.issuerName, verification.issuerEmail].filter(Boolean).join(" · ");

  return (
    <div className="mt-2 space-y-2">
      {verification.status === "REQUESTED" && (
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
          <span>Waiting for {asked || "the verifier"} to confirm.</span>
          <button type="button" onClick={withdraw} disabled={busy} className="btn btn-ghost btn-sm">Withdraw request</button>
        </div>
      )}
      {verification.status === "DECLINED" && (
        <p className="text-xs font-semibold text-muted">
          Not confirmed by {verification.decidedByName || "the verifier"}
          {verification.note ? `: "${verification.note}"` : "."} Edit the entry or ask someone else.
        </p>
      )}

      {verification.status !== "REQUESTED" && !open && (
        <button type="button" onClick={start} className="btn btn-soft btn-sm inline-flex items-center gap-1.5">
          <BadgeCheck aria-hidden size={14} /> Ask for verification
        </button>
      )}

      {open && (
        <form onSubmit={submit} className="space-y-3 rounded-card border border-line bg-surface-2 p-3">
          {role === "STUDENT" && (
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Who confirms it">
              <button type="button" role="radio" aria-checked={method === "TEACHER"} onClick={() => setMethod("TEACHER")}
                className={`btn btn-sm inline-flex items-center gap-1.5 ${method === "TEACHER" ? "btn-primary" : "btn-secondary"}`}>
                <UserCheck aria-hidden size={14} /> A teacher from my school
              </button>
              <button type="button" role="radio" aria-checked={method === "ISSUER_EMAIL"} onClick={() => setMethod("ISSUER_EMAIL")}
                className={`btn btn-sm inline-flex items-center gap-1.5 ${method === "ISSUER_EMAIL" ? "btn-primary" : "btn-secondary"}`}>
                <Mail aria-hidden size={14} /> The organisation, by email
              </button>
            </div>
          )}

          {method === "TEACHER" ? (
            <div>
              <label htmlFor={`verifier-${entry.id}`} className="label">Teacher</label>
              {teachers === null ? (
                <p className="text-sm text-muted">Loading teachers…</p>
              ) : teachers.length === 0 ? (
                <p className="text-sm text-muted">No teacher from your schools is on Praavyo right now. Ask the organisation by email instead.</p>
              ) : (
                <select id={`verifier-${entry.id}`} className="input w-full" value={choice} required disabled={busy}
                  onChange={(event) => setChoice(event.target.value)}>
                  <option value="">Choose a teacher</option>
                  {[...new Set(teachers.map((teacher) => teacher.schoolName))].map((school) => (
                    <optgroup key={school} label={school}>
                      {teachers.filter((teacher) => teacher.schoolName === school).map((teacher) => (
                        <option key={`${teacher.teacherId}|${teacher.schoolId}`} value={`${teacher.teacherId}|${teacher.schoolId}`}>
                          {teacher.name}{teacher.designation ? ` (${teacher.designation})` : ""}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Organisation's email" name={`issuer-email-${entry.id}`} type="email" value={email} required disabled={busy}
                onChange={(event) => setEmail(event.target.value)} placeholder="office@example.org" />
              <Input label="Organisation's name (optional)" name={`issuer-name-${entry.id}`} value={name} maxLength={120} disabled={busy}
                onChange={(event) => setName(event.target.value)} />
              <p className="text-xs text-muted sm:col-span-2">
                They get a link to confirm or decline, without signing up. It works for 14 days.
              </p>
            </div>
          )}

          {error && <p className="text-sm text-danger" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || (method === "TEACHER" && !teachers?.length)} className="btn btn-primary btn-sm">
              {busy ? "Sending..." : "Send request"}
            </button>
            <button type="button" disabled={busy} onClick={() => setOpen(false)} className="btn btn-secondary btn-sm">Cancel</button>
          </div>
        </form>
      )}
      {!open && error && <p className="text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
