"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { InviteForm } from "@/components/organizer/FindTalent";
import ContactParentButton from "@/components/public/ContactParentButton";

/** On a student's profile, for an approved organiser. Never a message to the student. */
export default function OrganiserActions({ studentId, profileId, category, item }) {
  const [inviting, setInviting] = useState(false);
  if (studentId) return <ContactParentButton studentId={studentId} />;
  if (!profileId) return <p className="text-sm text-muted">This student has not turned on invitations.</p>;
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm inline-flex items-center gap-2" onClick={() => setInviting(true)}><Send aria-hidden size={15} /> Invite through the school</button>
      {inviting && <InviteForm chosen={{ match: { id: profileId }, category, item }} onClose={() => setInviting(false)} />}
    </>
  );
}
