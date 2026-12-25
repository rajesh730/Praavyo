"use client";

import { useEffect, useState } from "react";
import { UserRoundX } from "lucide-react";
import { askConfirm } from "@pravyo/ui/dialogs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import AboutOrganizer from "@/components/organizer/AboutOrganizer";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import AlertBanner from "@/components/ui/AlertBanner";
import { matchingStudents, talentStudents } from "@/lib/talent/schoolTalents";

/** A student, their talents, and the one thing to do: approve, or take it back. */
export function TalentStudentRow({ student, onApprove, onRemove }) {
  const approved = student.profile.schoolApproval.status === "APPROVED";
  const talents = (student.profile.categories || []).map(({ item }) => item).join(", ");
  return (
    <li className="flex items-center gap-3 p-3.5 sm:p-4">
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{student.name}</p>
        <p className="text-sm text-muted">{[student.grade, talents || "No talent chosen"].filter(Boolean).join("\u00a0· ")}</p>
      </div>
      {approved ? (
        <>
          <span className="badge badge-success shrink-0">Approved</span>
          <OptionsMenu label={`Options for ${student.name}`} title={student.name} options={[{ label: "Remove approval", icon: UserRoundX, onSelect: onRemove, danger: true }]} />
        </>
      ) : (
        <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={onApprove}>Approve</button>
      )}
    </li>
  );
}

/** An organisation's opportunity, and the students who can be put forward for it. */
function OpportunityRow({ opportunity, students, open, onToggle, registering, onRegister }) {
  const registered = opportunity.registrations.length;
  const isRegistered = (student) => opportunity.registrations.some((row) => row.student.id === student.id && row.status !== "DECLINED");
  return (
    <li className="p-3.5 sm:p-4">
      <p className="font-semibold text-ink">{opportunity.title}</p>
      <p className="text-sm text-muted"><AboutOrganizer id={opportunity.organizerId} name={opportunity.organizer} prefix="" />&nbsp;· {opportunity.talent}</p>
      {opportunity.description && <p className="mt-1 text-sm text-body">{opportunity.description}</p>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {opportunity.registrationDeadline && <>Register by <AppDate value={opportunity.registrationDeadline} /></>}
          {opportunity.eventDate && <>{opportunity.registrationDeadline && "\u00a0· "}On <AppDate value={opportunity.eventDate} /></>}
          {registered > 0 && `\u00a0· ${registered} registered`}
        </p>
        <button type="button" className={`btn btn-sm ${open ? "btn-secondary" : "btn-primary"}`} aria-expanded={open} onClick={onToggle}>{open ? "Close" : "Choose a student"}</button>
      </div>
      {open && (students.length === 0 ? (
        <p className="mt-3 rounded-control bg-surface-2 p-3 text-sm text-muted">No approved student has this talent yet. Approve one below first.</p>
      ) : (
        <ul className="m-0 mt-3 list-none divide-y divide-line rounded-control bg-surface-2 p-0 px-3">
          {students.map((student) => (
            <li key={student.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 text-sm"><span className="font-semibold text-ink">{student.name}</span> <span className="text-muted">{student.grade}</span></span>
              {isRegistered(student)
                ? <span className="badge badge-success shrink-0">Registered</span>
                : <button type="button" className="btn btn-soft btn-sm shrink-0" disabled={registering === student.id} onClick={() => onRegister(student)}>{registering === student.id ? "Registering…" : "Register"}</button>}
            </li>
          ))}
        </ul>
      ))}
    </li>
  );
}

export default function SchoolTalentDiscoveryManager() {
  const [students, setStudents] = useState([]);
  const [requests, setRequests] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [search, setSearch] = useState("");
  const [openOpportunity, setOpenOpportunity] = useState("");
  const [registeringStudent, setRegisteringStudent] = useState("");
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shown, more] = useShowMore(talentStudents(students, search));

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

  const decideStudent = async (student, decision) => {
    const approve = decision === "APPROVE";
    const sure = await askConfirm(approve
      ? { title: `Did ${student.name} agree?`, message: "Organisations can then find this talent, without the name. Approve only after the student has agreed.", confirmLabel: "Yes, approve", tone: "info" }
      : { title: `Remove the approval of ${student.name}?`, message: "Organisations will no longer find this student.", confirmLabel: "Remove approval" });
    if (!sure) return;
    const res = await fetch("/api/school/talent-discovery/" + student.id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, studentPermissionConfirmed: approve, note: "Student permission recorded by school" }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage({ type: "error", message: payload.message || "Could not update student approval." });
    } else {
      setMessage({ type: "success", message: approve ? `${student.name} is approved.` : "Approval removed." });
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

  const registerStudent = async (opportunity, student) => {
    setRegisteringStudent(student.id);
    setMessage(null);
    try {
      const res = await fetch("/api/school/talent-opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opportunityId: opportunity.id, studentId: student.id }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not register student.");
      setMessage({ type: "success", message: "Student registered. Student confirmation is now required." });
      setOpenOpportunity("");
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setRegisteringStudent("");
    }
  };

  if (loading) return <div className="card p-5" role="status"><p className="text-sm text-muted">Loading talent opportunities…</p></div>;

  const waiting = requests.filter((row) => row.status === "PENDING_SCHOOL");
  return (
    <div className="space-y-6">
      <h1>Talent Discovery</h1>
      {message && <AlertBanner type={message.type} message={message.message} />}

      {waiting.length > 0 && (
        <section>
          <h2 className="mb-2 text-base">Requests to review</h2>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {waiting.map((row) => (
              <li key={row.id} className="p-3.5 sm:p-4">
                <p className="font-semibold text-ink">{row.student.name}&nbsp;· {row.item}</p>
                <p className="text-sm text-muted"><AboutOrganizer id={row.organizer?.id} name={row.organizer?.name} prefix="From " />: {row.opportunityTitle}</p>
                {row.message && <p className="mt-1 text-sm text-body">{row.message}</p>}
                <div className="mt-2 flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => decideRequest(row.id, "APPROVE")}>Send to the student</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => decideRequest(row.id, "DECLINE")}>Decline</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {opportunities.length > 0 && (
        <section>
          <h2 className="mb-2 text-base">Opportunities from organisations</h2>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {opportunities.map((opportunity) => (
              <OpportunityRow
                key={opportunity.id}
                opportunity={opportunity}
                students={matchingStudents(students, opportunity)}
                open={openOpportunity === opportunity.id}
                onToggle={() => setOpenOpportunity(openOpportunity === opportunity.id ? "" : opportunity.id)}
                registering={registeringStudent}
                onRegister={(student) => registerStudent(opportunity, student)}
              />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-base">Students and their talents</h2>
        <ListSearch label="Search all students" search={search} onSearch={setSearch} onClear={() => setSearch("")} />
        {shown.length === 0 ? (
          <div className="card mt-3">
            <EmptyState title={search ? "No students match" : "No student has chosen a talent yet"} description={search ? "" : "Students choose their talents in My Profile. You can also search for a student and approve them."} />
          </div>
        ) : (
          <ul className="list m-0 mt-3 list-none divide-y divide-line p-0">
            {shown.map((student) => (
              <TalentStudentRow key={student.id} student={student} onApprove={() => decideStudent(student, "APPROVE")} onRemove={() => decideStudent(student, "RESET")} />
            ))}
          </ul>
        )}
        {more}
      </section>
    </div>
  );
}
