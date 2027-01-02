"use client";

import { useCallback, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import TrainingAttendance from "@/components/freeTraining/TrainingAttendance";
import { readJson } from "@/lib/client/readJson";
import { FREE_TRAINING } from "@/lib/freeTraining/training";

/** Praavyo's own view: who has a seat, who waits, their emails, and the link of the class. */
export default function FreeTrainingList() {
  const [list, setList] = useState(null);
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");

  const run = useCallback(async (classLink) => {
    const saving = classLink !== undefined;
    try {
      const response = await fetch("/api/admin/free-training", saving
        ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ classLink }) }
        : { cache: "no-store" });
      const body = await readJson(response);
      if (!response.ok) throw new Error(body?.message);
      setList(body.data);
      setLink(body.data.classLink);
      setMessage(saving ? "Saved" : "");
    } catch (error) {
      setMessage(error.message || "Something went wrong. Please try again.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => run(), 0);
    return () => window.clearTimeout(timer);
  }, [run]);

  const emails = [...new Set((list?.people || []).filter((person) => person.hasSeat && person.email).map((person) => person.email))];
  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(emails.join(", "));
      // In "To", every student would see the others' addresses.
      setMessage(`${emails.length === 1 ? "1 email" : `${emails.length} emails`} copied. Paste into Bcc, not To, so students do not see each other's email.`);
    } catch {
      setMessage("The emails were not copied. Please try again.");
    }
  };

  return (
    <div className="space-y-4">
      <h1>{FREE_TRAINING.title}</h1>
      <form className="card space-y-2 p-4" onSubmit={(event) => { event.preventDefault(); run(link); }}>
        <label htmlFor="class-link" className="font-semibold text-ink">Link of the online class</label>
        <p className="text-sm text-muted">Only students with a seat see it.</p>
        <div className="flex flex-wrap gap-2">
          <input id="class-link" type="url" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://" className="input min-w-0 flex-1" />
          <button type="submit" className="btn btn-primary">Save</button>
        </div>
      </form>
      {message && <p role="status" className="font-semibold text-ink">{message}</p>}
      {list?.people.length > 0 && <TrainingAttendance list={list} onSaved={setList} />}
      {list && (list.people.length === 0 ? <EmptyState title="Nobody has registered yet" /> : (
        <section>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2>{Math.min(list.people.length, list.seats)} of {list.seats} seats taken</h2>
            {emails.length > 0 && <button type="button" onClick={copyEmails} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Copy aria-hidden size={16} /> Copy emails</button>}
          </div>
          <ol className="list m-0 list-none divide-y divide-line p-0">
            {list.people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-7 shrink-0 font-bold text-muted">{person.place}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{person.name}</span>
                  <span className="block text-sm text-muted">{[person.grade, person.school || "No school yet"].filter(Boolean).join(", ")}</span>
                  <span className={`block text-sm [overflow-wrap:anywhere] ${person.email ? "text-body" : "text-warning"}`}>{person.email || "No email"}</span>
                </span>
                {!person.hasSeat && <span className="badge badge-warning">Waiting</span>}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
