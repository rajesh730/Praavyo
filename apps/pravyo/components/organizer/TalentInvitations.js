"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { EmailLink, PhoneLink } from "@/components/shared/ContactLink";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { organizerSaw } from "@/lib/client/organizerSeen";
import useAnswer from "@/lib/client/useAnswer";

const STATE = {
  PENDING_ADMIN: ["Waiting for Praavyo", "warning"],
  PENDING_SCHOOL: ["Waiting for the school", "warning"],
  PENDING_STUDENT: ["Waiting for the student", "warning"],
  ACCEPTED: ["Said yes", "success"],
  DECLINED: ["Said no", "neutral"],
  WITHDRAWN: ["Withdrawn", "neutral"],
  REJECTED: ["Not approved", "danger"],
};
const listed = (...parts) => parts.filter(Boolean).join(", ");

/** After a yes: who the student is, and the school to call about it. */
function AcceptedStudent({ student, school }) {
  return (
    <div className="mt-3 rounded-control bg-success-soft p-3 text-sm text-ink">
      <p className="font-semibold">{listed(student.name, student.grade)}</p>
      {school?.phone || school?.email
        ? <p>Next, call {listed(school.contactName, school.name)}: {school.phone ? <PhoneLink phone={school.phone} /> : <EmailLink email={school.email} />}</p>
        : <p>There is no school to call. Ask Praavyo to connect you.</p>}
      {student.portfolioUrl && <a className="btn btn-secondary btn-sm mt-2" href={student.portfolioUrl} target="_blank" rel="noopener noreferrer">See profile</a>}
    </div>
  );
}

/** Students the organisation asked for. Who said yes comes first: they wait for a call. */
export function InvitationList({ requests }) {
  if (requests.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Mail} title="No invitations yet" action={<Link href="/organizer/talent-discovery" className="btn btn-primary">Find talent</Link>} />
      </div>
    );
  }
  const yes = ({ status }) => status === "ACCEPTED";
  return (
    <ul className="card list-none divide-y divide-line overflow-hidden p-0">
      {[...requests.filter(yes), ...requests.filter((request) => !yes(request))].map((request) => {
        const [label, tone] = STATE[request.status] || [request.status, "neutral"];
        return (
          <li key={request.id} className="p-4">
            <p className="break-words font-semibold text-ink">{request.opportunityTitle || "Invitation"}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
              <span className={`badge badge-${tone}`}>{label}</span>
              {[request.item, request.school?.name].filter(Boolean).join("\u00a0· ")}
            </p>
            {request.reviewReason && <p className="mt-1 text-sm text-ink"><strong>Praavyo says:</strong> {request.reviewReason}</p>}
            {request.student && <AcceptedStudent student={request.student} school={request.school} />}
          </li>
        );
      })}
    </ul>
  );
}

export default function TalentInvitations() {
  const { answer, error } = useAnswer("/api/talent-discovery/requests");
  const requests = answer?.data?.requests;
  const someoneSaidYes = Boolean(requests?.some(({ student }) => student));

  // Seen here, so it is no longer new on Home and in the menu.
  useEffect(() => {
    if (someoneSaidYes) organizerSaw(["STUDENT_ACCEPTED"]);
  }, [someoneSaidYes]);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Invitations</h1>
      {error && <AlertBanner type="error" title="The invitations could not be loaded" message={error} />}
      {requests ? <InvitationList requests={requests} /> : !error && <LoadingState title="Loading invitations" message="" />}
    </div>
  );
}
