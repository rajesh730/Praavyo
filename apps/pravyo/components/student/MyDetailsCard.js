"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, LockKeyhole } from "lucide-react";
import { readJson } from "@/lib/client/readJson";
import AlertBanner from "@/components/ui/AlertBanner";
import { EMPTY_DETAILS, NameAndGradeFields, OptionalFields } from "@/components/student/StudentDetailsFields";

async function call(body) {
  const response = await fetch("/api/student/my-details", {
    method: body ? "PATCH" : "GET",
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.message || "Something went wrong. Try again.");
  return payload.data;
}

const PERSONAL = [["Name", "name"], ["Praavyo ID", "platformStudentId"], ["IEMIS", "iemisNumber"], ["Email", "email"], ["Phone", "phone"], ["Parent's phone", "parentPhone"]];
const AT_SCHOOL = [["School", "schoolName"], ["Grade", "grade"], ["Roll number", "rollNumber"]];

/**
 * Settings: who the student is. Without a school they keep these details
 * correct themselves; once a school connects it does, and they are read only.
 * `part="school"`: the place at the school, on its own tab.
 */
export default function MyDetailsCard({ part = "personal" }) {
  const [details, setDetails] = useState(null);
  const [form, setForm] = useState(EMPTY_DETAILS);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    call().then((data) => live && setDetails(data)).catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const edit = () => {
    setForm({ firstName: details.firstName, middleName: details.middleName, lastName: details.lastName, grade: details.grade, parentPhone: details.parentPhone, phone: details.phone, schoolName: details.schoolName });
    setError("");
    setEditing(true);
  };
  const save = async (values) => {
    setBusy(true);
    setError("");
    try {
      setDetails(await call(values));
      setEditing(false);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const managed = Boolean(details?.managedBySchool);
  const rows = (managed ? (part === "school" ? AT_SCHOOL : PERSONAL) : [...PERSONAL, ["Grade", "grade"], ["School", "schoolName"]])
    .filter(([, key]) => details?.[key]);

  return (
    <>
    <section className="card p-4" aria-labelledby="my-details">
      <h2 id="my-details" className="sr-only">{part === "school" ? "My school" : "Personal info"}</h2>
      {error && <div className="mb-3"><AlertBanner type="error" message={error} /></div>}
      {!details && !error && <p className="text-sm text-muted">Loading…</p>}

      {details && !editing && (
        <>
          <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2">
            {rows.map(([label, key]) => (
              <div key={key}><dt className="text-muted">{label}</dt><dd className="break-words font-semibold text-ink">{details[key]}</dd></div>
            ))}
          </dl>
          {!managed && <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={edit}>Edit</button>}
          {managed && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              <LockKeyhole className="shrink-0" aria-hidden="true" size={16} /> Something wrong? Ask your school to correct it.
            </p>
          )}
          {details.gradeNeedsConfirmation && (
            <div className="mt-4 rounded-card bg-warning-soft p-3 text-sm">
              <p className="font-semibold text-ink">A new school year has started. Are you still in {details.grade}?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => save(details)}>Yes, {details.grade}</button>
                <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={edit}>Change grade</button>
              </div>
            </div>
          )}
        </>
      )}

      {editing && (
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save(form); }}>
          <NameAndGradeFields form={form} onChange={change} disabled={busy} />
          <OptionalFields form={form} onChange={change} disabled={busy} />
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
    {part === "personal" && (
      <Link href="/student/journey/manage" className="card flex items-center justify-between gap-3 p-4 transition-colors hover:bg-surface-2">
        <span className="font-semibold text-ink">Photo, About me and who can see my profile</span>
        <ChevronRight aria-hidden="true" className="shrink-0 text-muted" />
      </Link>
    )}
    </>
  );
}
