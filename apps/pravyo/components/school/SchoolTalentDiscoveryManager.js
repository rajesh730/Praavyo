"use client";

import { useEffect, useMemo, useState } from "react";
import AlertBanner from "@/components/ui/AlertBanner";

export default function SchoolTalentDiscoveryManager() {
  const [students, setStudents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [search, setSearch] = useState("");
  const [opportunitySearch, setOpportunitySearch] = useState("");
  const [permissionStudent, setPermissionStudent] = useState("");
  const [permissionConfirmed, setPermissionConfirmed] = useState(false);
  const [selectedOpportunity, setSelectedOpportunity] = useState("");
  const [registeringStudent, setRegisteringStudent] = useState("");
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  const filtered = useMemo(
    () => students.filter((row) => (row.name + " " + row.grade).toLowerCase().includes(search.toLowerCase())),
    [students, search]
  );
  const visibleOpportunities = useMemo(
    () => opportunities.filter((row) => (row.title + " " + row.talent + " " + row.organizer).toLowerCase().includes(opportunitySearch.toLowerCase())),
    [opportunities, opportunitySearch]
  );
  const selected = opportunities.find((row) => row.id === selectedOpportunity);
  const approvedStudents = filtered.filter((row) => row.profile.schoolApproval.status === "APPROVED" && row.profile.schoolApproval.studentPermissionConfirmed);

  const load = async () => {
    const [studentsRes, requestsRes, opportunitiesRes] = await Promise.all([
      fetch("/api/school/talent-discovery", { cache: "no-store" }),
      fetch("/api/school/talent-discovery/requests", { cache: "no-store" }),
      fetch("/api/school/talent-opportunities", { cache: "no-store" }),
    ]);
    const [studentsPayload, requestsPayload, opportunitiesPayload] = await Promise.all([
      studentsRes.json().catch(() => ({})),
      requestsRes.json().catch(() => ({})),
      opportunitiesRes.json().catch(() => ({})),
    ]);
    setStudents(studentsPayload.data?.students || []);
    setRequests(requestsPayload.data?.requests || []);
    setOpportunities(opportunitiesPayload.data?.opportunities || []);
  };

  useEffect(() => {
    let live = true;
    // Initial data loading is an intentional external-request lifecycle.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
      .catch(() => live && setMessage({ type: "error", message: "Could not load talent opportunities." }))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  const decideStudent = async (studentId, decision) => {
    const res = await fetch("/api/school/talent-discovery/" + studentId, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        decision,
        studentPermissionConfirmed: decision === "APPROVE" && permissionConfirmed,
        note: "Student permission recorded by school",
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage({ type: "error", message: payload.message || "Could not update student approval." });
    } else {
      setMessage({ type: "success", message: decision === "APPROVE" ? "Student approved for talent discovery." : "School approval removed." });
      setPermissionStudent("");
      setPermissionConfirmed(false);
      load();
    }
  };

  const decideRequest = async (requestId, decision) => {
    const res = await fetch("/api/school/talent-discovery/requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, decision }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) setMessage({ type: "error", message: payload.message || "Could not update request." });
    else {
      setMessage({ type: "success", message: decision === "APPROVE" ? "Request forwarded to student." : "Request declined." });
      load();
    }
  };

  const registerStudent = async (student) => {
    if (!selected) return;
    setRegisteringStudent(student.id);
    setMessage(null);
    try {
      const res = await fetch("/api/school/talent-opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: selected.id, studentId: student.id }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not register student.");
      setMessage({ type: "success", message: "Student registered. Student confirmation is now required." });
      setSelectedOpportunity("");
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setRegisteringStudent("");
    }
  };

  if (loading) {
    return <div className="card p-5" role="status"><p className="text-sm font-semibold text-muted">Loading talent opportunities…</p></div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-strong">School-managed opportunities</p>
        <h1 className="mt-1 text-2xl font-semibold text-ink">Talent Discovery</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Approved organisations publish opportunities. Your school reviews the announcement, chooses a student whose talent permission is confirmed, and registers that student. The student then confirms participation.
        </p>
      </div>
      {message && <AlertBanner type={message.type} message={message.message} />}

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line p-4">
          <div>
            <h2 className="font-semibold text-ink">Opportunities from organisations</h2>
            <p className="mt-1 text-sm text-muted">The organisation cannot choose a student here. Your school remains in control of nominations.</p>
          </div>
          <input className="input w-full sm:w-72" value={opportunitySearch} onChange={(event) => setOpportunitySearch(event.target.value)} placeholder="Search opportunities" />
        </div>
        {visibleOpportunities.length === 0 ? (
          <p className="p-4 text-sm text-muted">No open opportunities are available for this school.</p>
        ) : (
          <div className="divide-y divide-line">
            {visibleOpportunities.map((opportunity) => (
              <div key={opportunity.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{opportunity.title}</p>
                    <p className="text-sm text-muted">{opportunity.organizer} · {opportunity.talent} · {opportunity.opportunityType.replaceAll("_", " ")}</p>
                    <p className="mt-2 max-w-3xl text-sm text-body">{opportunity.description}</p>
                    <p className="mt-2 text-xs font-semibold text-muted">
                      {opportunity.registrationDeadline ? "Register by " + new Date(opportunity.registrationDeadline).toLocaleDateString() : "No registration deadline"}
                      {opportunity.eventDate ? " · Opportunity date " + new Date(opportunity.eventDate).toLocaleDateString() : ""}
                    </p>
                  </div>
                  <span className="badge badge-success">OPEN</span>
                </div>
                {opportunity.registrations.length > 0 && (
                  <p className="text-sm font-semibold text-brand-strong">
                    {opportunity.registrations.length} student registration{opportunity.registrations.length === 1 ? "" : "s"} from this school
                  </p>
                )}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedOpportunity(selectedOpportunity === opportunity.id ? "" : opportunity.id)}>
                  {selectedOpportunity === opportunity.id ? "Close student list" : "Choose and register a student"}
                </button>
                {selectedOpportunity === opportunity.id && (
                  <div className="rounded-card border border-brand-line bg-brand-soft p-4">
                    <p className="text-sm font-semibold text-ink">Choose a permitted student</p>
                    <p className="mt-1 text-sm text-muted">Only students with school approval and recorded permission are listed.</p>
                    <input className="input mt-3 w-full" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student name or grade" />
                    <div className="mt-3 space-y-2">
                      {approvedStudents
                        .filter((student) => !opportunity.eligibleGrades?.length || opportunity.eligibleGrades.includes(student.grade))
                        .filter((student) => student.profile.categories.some((item) => item.category === opportunity.category && item.item === opportunity.talent))
                        .map((student) => {
                          const alreadyRegistered = opportunity.registrations.some((registration) => registration.student.id === student.id && registration.status !== "DECLINED");
                          return (
                            <div key={student.id} className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface p-3">
                              <div><p className="font-semibold text-ink">{student.name}</p><p className="text-sm text-muted">{student.grade || "Grade not set"} · {opportunity.talent}</p></div>
                              <button type="button" className="btn btn-primary btn-sm" disabled={alreadyRegistered || registeringStudent === student.id} onClick={() => registerStudent(student)}>
                                {alreadyRegistered ? "Already registered" : registeringStudent === student.id ? "Registering…" : "Register student"}
                              </button>
                            </div>
                          );
                        })}
                      {approvedStudents.filter((student) => !opportunity.eligibleGrades?.length || opportunity.eligibleGrades.includes(student.grade)).filter((student) => student.profile.categories.some((item) => item.category === opportunity.category && item.item === opportunity.talent)).length === 0 && (
                        <p className="text-sm text-muted">No permitted student matches this opportunity. Approve the student and record their permission below first.</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line p-4">
          <h2 className="font-semibold text-ink">Requests waiting for school review</h2>
          <p className="mt-1 text-sm text-muted">These are older direct requests. Review them only when the school is the correct gatekeeper.</p>
        </div>
        {requests.filter((row) => row.status === "PENDING_SCHOOL").length === 0 ? (
          <p className="p-4 text-sm text-muted">No direct requests waiting for review.</p>
        ) : (
          <div className="divide-y divide-line">
            {requests.filter((row) => row.status === "PENDING_SCHOOL").map((row) => (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div><p className="font-semibold text-ink">{row.student.name} · {row.item}</p><p className="text-sm text-muted">{row.opportunityTitle}{row.message ? " · " + row.message : ""}</p></div>
                <div className="flex gap-2"><button type="button" className="btn btn-primary btn-sm" onClick={() => decideRequest(row.id, "APPROVE")}>Forward to student</button><button type="button" className="btn btn-secondary btn-sm" onClick={() => decideRequest(row.id, "DECLINE")}>Decline</button></div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <div><h2 className="font-semibold text-ink">Student talent permission</h2><p className="mt-1 text-sm text-muted">Approve talent only after the student has agreed. This is what makes a student eligible for school registration.</p></div>
          <input className="input w-full sm:w-64" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students" />
        </div>
        <div className="divide-y divide-line">
          {filtered.map((row) => (
            <div key={row.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-semibold text-ink">{row.name}</p><p className="text-sm text-muted">{row.grade || "Grade not set"} · {row.profile.categories?.map((item) => item.item).join(", ") || "No talents selected"}</p></div>
                <div className="flex items-center gap-2">{row.profile.schoolApproval.status === "APPROVED" && <span className="badge badge-success">Permission confirmed</span>}{row.profile.studentOptIn && <span className="badge badge-neutral">Student opted in</span>}{row.profile.schoolApproval.status !== "APPROVED" && <button type="button" className="btn btn-primary btn-sm" onClick={() => { setPermissionStudent(permissionStudent === row.id ? "" : row.id); setPermissionConfirmed(false); }}>Approve talent</button>}{row.profile.schoolApproval.status === "APPROVED" && <button type="button" className="btn btn-secondary btn-sm" onClick={() => decideStudent(row.id, "RESET")}>Remove approval</button>}</div>
              </div>
              {permissionStudent === row.id && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-card border border-brand-line bg-brand-soft p-3"><label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" checked={permissionConfirmed} onChange={(event) => setPermissionConfirmed(event.target.checked)} /> I confirm the student agreed</label><button type="button" className="btn btn-primary btn-sm" disabled={!permissionConfirmed} onClick={() => decideStudent(row.id, "APPROVE")}>Confirm permission</button></div>}
            </div>
          ))}
          {filtered.length === 0 && <p className="p-4 text-sm text-muted">No students match this search.</p>}
        </div>
      </section>
    </div>
  );
}
