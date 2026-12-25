"use client";

import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { readJson } from "@/lib/client/readJson";
import AlertBanner from "@/components/ui/AlertBanner";

async function send(body) {
  const response = await fetch("/api/school/student-connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.message || "Something went wrong. Try again.");
  return payload.data;
}

const placeOf = (row) => [row.grade, row.section, row.rollNumber && `Roll ${row.rollNumber}`].filter(Boolean).join("\u00a0· ");

/**
 * A student who already has their own Praavyo account gives the school a
 * one-time code. The school checks who it is, then says whether they are
 * already in its list. `initial` opens on the last step, when "add" found that
 * the student is already here.
 */
export default function ConnectStudentPanel({ initial = null, onAddNew, onConnected }) {
  const [code, setCode] = useState(initial?.code || "");
  const [found, setFound] = useState(initial ? { student: initial.student, matches: [initial.match] } : null);
  const [picked, setPicked] = useState(initial?.match || null);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState(null);
  const [listOpen, setListOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (work) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const check = (event) => {
    event.preventDefault();
    run(async () => {
      const data = await send({ action: "check", code });
      setFound(data);
      setListOpen(data.matches.length > 0);
    });
  };
  const find = (event) => {
    event.preventDefault();
    run(async () => {
      const response = await fetch(`/api/students?limit=10&search=${encodeURIComponent(search.trim())}`, { cache: "no-store" });
      const data = await readJson(response);
      if (!response.ok) throw new Error(data.message || "Could not search. Try again.");
      setRows(data.students.map((row) => ({ id: row._id, name: row.name, grade: row.grade, section: row.section, rollNumber: row.rollNumber })));
    });
  };
  const merge = () => run(async () => onConnected(await send({ action: "merge", code, studentId: picked.id })));
  const restart = () => { setFound(null); setPicked(null); setRows(null); setSearch(""); setListOpen(false); setCode(""); setError(""); };

  const problem = error && <AlertBanner type="error" title="Connect a student" message={error} />;

  if (!found) {
    return (
      <form onSubmit={check} className="space-y-4">
        <p className="text-sm text-muted">
          Some students already have their own Praavyo account. Ask the student for their code (Home, then Connect my school) and connect that account. Do not make a second one.
        </p>
        {problem}
        <div>
          <label htmlFor="connect-code" className="label">Student&apos;s code</label>
          <input
            id="connect-code"
            name="connectCode"
            className="input w-full max-w-xs text-lg font-semibold uppercase tracking-widest"
            placeholder="ABCD-2345"
            autoComplete="off"
            autoCapitalize="characters"
            maxLength={12}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy || !code.trim()}>
          {busy ? "Checking…" : <>Check code <ArrowRight aria-hidden /></>}
        </button>
      </form>
    );
  }

  const { student } = found;
  if (picked) {
    return (
      <div className="space-y-4">
        <h2>Are these the same student?</h2>
        {problem}
        <div className="grid gap-3 sm:grid-cols-2">
          <Person title="The student's own account" name={student.name} lines={[student.grade, student.platformStudentId]} />
          <Person title="In your student list" name={picked.name} lines={[placeOf(picked)]} />
        </div>
        <div className="rounded-control border border-warning-line bg-warning-soft p-4 text-sm text-ink">
          <p className="font-semibold">Be sure before you connect. Only Praavyo support can undo it.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>The student will see the results and notices of {picked.name}.</li>
            <li>Their certificates, events and portfolio move into your record.</li>
            <li>They keep their own email and password. The password from the school stops working.</li>
          </ul>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => { setPicked(null); setListOpen(true); }}>No, go back</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={merge}>{busy ? "Connecting…" : "Yes, same student. Connect"}</button>
        </div>
      </div>
    );
  }

  const choices = rows || found.matches;
  return (
    <div className="space-y-4">
      {problem}
      <Person
        title="This code belongs to"
        name={student.name}
        lines={[`${student.grade}, as the student wrote it`, student.claimedSchoolName && `School written by the student: ${student.claimedSchoolName}`, student.platformStudentId]}
      />
      <h2>Is {student.name.split(" ")[0]} already in your student list?</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => onAddNew({ code, student })}>No, add to my school</button>
        <button type="button" className="btn btn-secondary" aria-expanded={listOpen} disabled={busy} onClick={() => setListOpen(true)}>Yes, find in my list</button>
      </div>
      {listOpen && (
        <section className="rounded-card border border-line p-4">
          <form onSubmit={find} className="flex gap-2">
            <label htmlFor="connect-search" className="sr-only">Search your students</label>
            <input id="connect-search" name="connectSearch" className="input min-w-0 flex-1" placeholder="Name, roll or IEMIS number" value={search} onChange={(event) => setSearch(event.target.value)} />
            <button type="submit" className="btn btn-secondary" aria-label="Search" disabled={busy || !search.trim()}><Search aria-hidden /></button>
          </form>
          {!rows && choices.length > 0 && <p className="mt-3 text-sm text-muted">Same name in your list:</p>}
          {rows && !rows.length && <p className="mt-3 text-sm text-muted">No student found.</p>}
          <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
            {choices.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="break-words font-semibold text-ink">{row.name}</p><p className="text-sm text-muted">{placeOf(row)}</p></div>
                <button type="button" className="btn btn-secondary btn-sm shrink-0" disabled={busy} onClick={() => setPicked(row)}>Choose</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={restart}>Use another code</button>
    </div>
  );
}

function Person({ title, name, lines }) {
  return (
    <div className="rounded-card border border-line p-4">
      <p className="text-sm text-muted">{title}</p>
      <p className="mt-1 break-words text-lg font-semibold text-ink">{name}</p>
      {lines.filter(Boolean).map((line) => <p key={line} className="break-words text-sm text-muted">{line}</p>)}
    </div>
  );
}
