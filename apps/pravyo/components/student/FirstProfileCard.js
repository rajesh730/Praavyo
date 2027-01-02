"use client";

import { useState } from "react";
import Link from "next/link";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

/**
 * Shown until the student has said who sees the profile. New students are told
 * that it is open; for the others nothing opens before they press the button.
 */
export default function FirstProfileCard({ name, photoUrl, onOpened }) {
  const { answer, again } = useAnswer("/api/student/public-profile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const profile = answer?.data.publicProfile;
  if (!profile || profile.chosen) return null;

  const isOpen = profile.visibility !== "PRIVATE";
  const open = async () => {
    setBusy(true);
    setError("");
    try {
      await sendJson("PATCH", "/api/student/public-profile", { visibility: "PRAAVYO" });
      onOpened?.();
      again();
    } catch (reason) {
      setError(reason.message);
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="first-profile" className="card border-t-4 border-t-marigold p-5 text-center">
      <PersonPhoto name={name} url={photoUrl} size={80} className="mx-auto" />
      <h2 id="first-profile" className="mt-3 text-xl">Your profile is {isOpen ? "open" : "ready"}{name ? `, ${name.split(" ")[0]}` : ""}</h2>
      <p className="mx-auto mt-1 max-w-md text-body">{isOpen ? "Students, teachers, schools and approved organisations on Praavyo can see it. It is not on Google." : "Open it to students, teachers, schools and approved organisations on Praavyo. It will not be on Google."} Nobody sees your marks, phone or address.</p>
      {answer.data.contactByParentPhone && <p className="mx-auto mt-1 max-w-md text-sm text-muted">{isOpen ? "After your OK, approved" : "Approved"} organisers who want to contact you see your parent&apos;s phone number, if you added it.</p>}
      <div className="mx-auto mt-4 grid max-w-sm gap-2">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={open}>{isOpen ? "OK" : busy ? "Opening…" : "Good, open my profile"}</button>
        <Link href={`${PROFILE_PATH}/manage`} className="btn btn-secondary">Choose who can see it</Link>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    </section>
  );
}
