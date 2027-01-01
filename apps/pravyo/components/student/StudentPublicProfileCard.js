"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import Input from "@/components/ui/Input";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { VisibilityChoices, WhatPeopleSee } from "@/components/student/ProfileVisibility";
import ShareProfileSheet from "@/components/student/ShareProfileSheet";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { STUDENT_BIO_MAX_LENGTH } from "@pravyo/core/studentProfile";

export function ProfileForm({ profile, contactByParentPhone, onSaved }) {
  const [form, setForm] = useState({
    // Never chosen: the recommended answer stands ready, and opens only with Save.
    visibility: profile.chosen ? profile.visibility : "PRAAVYO",
    headline: profile.headline,
    bio: profile.bio,
  });
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [said, setSaid] = useState({});
  const change = (part) => { setSaid({}); setForm((current) => ({ ...current, ...part })); };

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setSaid({});
    try {
      const { data } = await sendJson("PATCH", "/api/student/public-profile", form);
      const now = data.publicProfile;
      setForm((current) => ({ ...current, visibility: now.visibility }));
      setSaid({ text: form.visibility === "PUBLIC" && now.visibility !== "PUBLIC" ? "Saved. We asked your parent. Until they say yes, everyone on Praavyo can see it." : "Saved." });
      onSaved(now);
    } catch (reason) {
      setSaid({ error: true, text: reason.message });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="card space-y-4 p-4 sm:p-5">
      <VisibilityChoices value={form.visibility} internet={profile.internet} alone={profile.alone} disabled={busy} onChange={(visibility) => change({ visibility })} />
      <WhatPeopleSee />
      {contactByParentPhone && form.visibility !== "PRIVATE" && <p className="text-sm text-muted">Approved organisers who want to contact you see your parent&apos;s phone number, if you added it.</p>}
      <Input label="Headline (optional)" name="student-profile-headline" value={form.headline} maxLength={160} disabled={busy} placeholder="e.g. Writer and science fan" onChange={(event) => change({ headline: event.target.value })} />
      <div>
        <label htmlFor="student-profile-bio" className="label">About me (optional)</label>
        <textarea id="student-profile-bio" className="input w-full" rows={6} maxLength={STUDENT_BIO_MAX_LENGTH} value={form.bio} disabled={busy} onChange={(event) => change({ bio: event.target.value })} />
      </div>
      {said.text && <p className={`rounded-control px-3 py-2 text-sm ${said.error ? "bg-danger-soft text-danger" : "bg-success-soft text-ink"}`} role={said.error ? "alert" : "status"}>{said.text}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving…" : "Save"}</button>
        {profile.visibility !== "PRIVATE" && <button type="button" disabled={busy} onClick={() => setSharing(true)} className="btn btn-secondary inline-flex items-center gap-2"><Share2 aria-hidden size={16} /> Share</button>}
      </div>
      {sharing && <ShareProfileSheet path={profile.publicPath} name="My profile" everyone={profile.visibility === "PUBLIC"} onClose={() => setSharing(false)} />}
    </form>
  );
}

/** Manage profile: who sees it, and the student's own words. */
export default function StudentPublicProfileCard() {
  const { answer, error } = useAnswer("/api/student/public-profile");
  const [saved, setSaved] = useState(null);
  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading your profile" />;
  return <ProfileForm profile={saved || answer.data.publicProfile} contactByParentPhone={answer.data.contactByParentPhone} onSaved={setSaved} />;
}
