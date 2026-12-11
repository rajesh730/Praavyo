"use client";

import { useEffect, useMemo, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";

export default function SchoolTalentDiscoveryManager() {
  const [students, setStudents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [search, setSearch] = useState("");
  const [permissionStudent, setPermissionStudent] = useState("");
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const filtered = useMemo(() => students.filter((row) => `${row.name} ${row.grade}`.toLowerCase().includes(search.toLowerCase())), [students, search]);

  const load = async () => {
    const [studentsRes, requestsRes] = await Promise.all([fetch("/api/school/talent-discovery", { cache: "no-store" }), fetch("/api/school/talent-discovery/requests", { cache: "no-store" })]);
    const studentsPayload = await studentsRes.json().catch(() => ({}));
    const requestsPayload = await requestsRes.json().catch(() => ({}));
    setStudents(studentsPayload.data?.students || []); setRequests(requestsPayload.data?.requests || []);
  };
  useEffect(() => {
    let live = true;
    Promise.all([fetch("/api/school/talent-discovery", { cache: "no-store" }), fetch("/api/school/talent-discovery/requests", { cache: "no-store" })])
      .then(async ([studentsRes, requestsRes]) => {
        const [studentsPayload, requestsPayload] = await Promise.all([studentsRes.json(), requestsRes.json()]);
        if (!live) return;
        setStudents(studentsPayload.data?.students || []);
        setRequests(requestsPayload.data?.requests || []);
      })
      .catch(() => live && setMessage({ type: "error", message: "Could not load talent discovery." }))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  const decideStudent = async (studentId, decision) => {
    const res = await fetch(`/api/school/talent-discovery/${studentId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, studentPermissionConfirmed: decision === "APPROVE" && permissionConfirmed, note: "Student permission recorded by school" }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not update student approval." });
    else { setMessage({ type: "success", message: decision === "APPROVE" ? "Student approved for talent discovery." : "School approval removed." }); setPermissionStudent(""); setPermissionConfirmed(false); load(); }
  };

  const decideRequest = async (requestId, decision) => {
    const res = await fetch("/api/school/talent-discovery/requests", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId, decision }) });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not update request." });
    else { setMessage({ type: "success", message: decision === "APPROVE" ? "Request forwarded to student." : "Request declined." }); load(); }
  };

  if (loading) return <div className="card p-5" role="status"><p className="text-sm font-semibold text-muted">Loading Talent Discovery…</p></div>;

  return <div className="space-y-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">School approval</p><h1 className="mt-1 text-2xl font-semibold text-ink">Talent Discovery</h1><p className="mt-1 max-w-3xl text-sm text-muted">Approve a student only after they have agreed. Clubs see anonymous matches; this school can review requests before forwarding them.</p></div>{message && <AlertBanner type={message.type} message={message.message} />}
    <section className="card overflow-hidden"><div className="border-b border-line p-4"><h2 className="font-semibold text-ink">Opportunity requests</h2><p className="mt-1 text-sm text-muted">Forwarding a request does not reveal private school records.</p></div>{requests.filter((row) => row.status === "PENDING_SCHOOL").length === 0 ? <p className="p-4 text-sm text-muted">No requests waiting for school review.</p> : <div className="divide-y divide-line">{requests.filter((row) => row.status === "PENDING_SCHOOL").map((row) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold text-ink">{row.student.name} · {row.item}</p><p className="text-sm text-muted">{row.opportunityTitle}{row.message ? ` · ${row.message}` : ""}</p></div><div className="flex gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={() => decideRequest(row.id, "APPROVE")}>Forward to student</button><button type="button" className="btn btn-secondary btn-sm" onClick={() => decideRequest(row.id, "DECLINE")}>Decline</button></div></div>)}</div>}</section>
    <section className="card overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><div><h2 className="font-semibold text-ink">Student approvals</h2><p className="mt-1 text-sm text-muted">The school records permission; students can also opt in themselves.</p></div><input className="input w-full sm:w-64" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students" /></div><div className="divide-y divide-line">{filtered.map((row) => <div key={row.id} className="p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-ink">{row.name}</p><p className="text-sm text-muted">{row.grade || "Grade not set"} · {row.profile.categories?.map((item) => item.item).join(", ") || "No talents selected"}</p></div><div className="flex items-center gap-2">{row.profile.schoolApproval.status === "APPROVED" && <span className="badge badge-success">School approved</span>}{row.profile.studentOptIn && <span className="badge badge-neutral">Student opted in</span>}{row.profile.schoolApproval.status !== "APPROVED" && <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPermissionStudent(permissionStudent === row.id ? "" : row.id); setPermissionConfirmed(false); }}>Approve</button>}{row.profile.schoolApproval.status === "APPROVED" && <button type="button" className="btn btn-secondary btn-sm" onClick={() => decideStudent(row.id, "RESET")}>Remove approval</button>}</div></div>{permissionStudent === row.id && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-brand-line bg-brand-soft p-3"><label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" checked={permissionConfirmed} onChange={(event) => setPermissionConfirmed(event.target.checked)} /> I confirm the student agreed</label><button type="button" className="btn btn-primary btn-sm" disabled={!permissionConfirmed} onClick={() => decideStudent(row.id, "APPROVE")}>Confirm approval</button></div>}</div>)}{filtered.length === 0 && <p className="p-4 text-sm text-muted">No students match this search.</p>}</div></section>
  </div>;
}

