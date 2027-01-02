"use client";

import { useState } from "react";
import Link from "next/link";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

/**
 * Shown until the student has said who sees the profile. New students are told
 * that it is open (`small`: in two lines, on top of the Wall); for the others nothing opens before they press the button.
 */
export default function FirstProfileCard({ name, photoUrl, onOpened, small = false }) {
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

  if (small) {
    return (
      <section aria-labelledby="first-profile" className="card border-l-4 border-l-marigold p-3.5">
        <h2 id="first-profile" className="text-base">{isOpen ? "Your profile is open" : "Open your profile?"}</h2>
        <p className="text-sm text-body">Everyone signed in to Praavyo {isOpen ? "sees" : "will see"} it, not Google. Never your marks, phone or address.{answer.data.contactByParentPhone && ` ${isOpen ? "After your OK, approved" : "Approved"} organisers can see your parent's phone number, if you added it.`}</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={open}>{isOpen ? "OK" : busy ? "Opening…" : "Open it"}</button>
          <Link href={`${PROFILE_PATH}/manage`} className="btn btn-secondary btn-sm">Choose who can see it</Link>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
      </section>
    );
  }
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
