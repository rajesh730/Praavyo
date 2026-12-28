"use client";

import { useCallback, useEffect, useState } from "react";
import EmptyState from "@/components/shared/EmptyState";
import { readJson } from "@/lib/client/readJson";
import { FREE_TRAINING } from "@/lib/freeTraining/training";

/** Praavyo's own view: who has a seat, who waits, and the link of the class. */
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
      {list && (list.people.length === 0 ? <EmptyState title="Nobody has registered yet" /> : (
        <section>
          <h2 className="mb-2">{Math.min(list.people.length, list.seats)} of {list.seats} seats taken</h2>
          <ol className="list m-0 list-none divide-y divide-line p-0">
            {list.people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 px-4 py-3">
                <span className="w-7 shrink-0 font-bold text-muted">{person.place}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{person.name}</span>
                  <span className="block text-sm text-muted">{[person.grade, person.school || "No school yet"].filter(Boolean).join(", ")}</span>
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
