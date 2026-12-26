"use client";

import { useEffect, useState } from "react";
import { askConfirm } from "@pravyo/ui/dialogs";
import { readJson } from "@/lib/client/readJson";
import ImageUploadField from "@/components/media/ImageUploadField";
import OrganizationDetailsCard from "@/components/organizer/OrganizationDetailsCard";
import PhotoGallery from "@/components/public/PhotoGallery";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import FeatherBanner from "@/components/public/FeatherBanner";
import AlertBanner from "@/components/ui/AlertBanner";

const MOST_PHOTOS = 12;

/** Pictures are saved as soon as they are chosen. */
function usePictures(setProfile) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (change) => {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/organizer/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(change) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Please try again.");
      setProfile(json.data.profile);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSaving(false);
    }
  };
  return { saving, error, save };
}

/** The logo (home page, events, certificates) and the wide photo behind it. */
function LogoAndCover({ profile, setProfile }) {
  const { saving, error, save } = usePictures(setProfile);
  const remove = async (key, what) => {
    if (await askConfirm({ title: `Remove the ${what}?`, confirmLabel: "Remove", danger: true })) save({ [key]: "" });
  };
  const picture = (key, purpose, what, maxEdge) => (
    <div className="flex flex-wrap items-center gap-2">
      <ImageUploadField purpose={purpose} value={null} onChange={(asset) => asset?.url && save({ [key]: asset.url })} label={`${profile[key] ? "Change" : "Add"} ${what}`} maxEdge={maxEdge} allowRemove={false} buttonClassName="btn btn-secondary inline-flex items-center gap-2" />
      {profile[key] && <button type="button" disabled={saving} onClick={() => remove(key, what)} className="btn btn-ghost text-danger">Remove {what}</button>}
    </div>
  );
  return (
    <section id="pictures" className="card scroll-mt-20 overflow-hidden">
      {profile.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.coverUrl} alt="Your cover" className="h-32 w-full object-cover sm:h-44" />
      ) : <FeatherBanner className="h-24 sm:h-32" />}
      <div className="space-y-3 px-4 pb-4">
        <SchoolLogoMark imageUrl={profile.logoUrl} name={profile.organizationName || profile.name} className="relative -mt-12 h-24 w-24" shapeClassName="rounded-card" />
        <h2>Logo and cover photo</h2>
        <p className="text-sm text-muted">The logo is also on your events and certificates. A wide photo works best as the cover.</p>
        {error && <AlertBanner type="error" title="Not saved" message={error} />}
        {picture("logoUrl", "ORGANIZER_LOGO", "logo", 512)}
        {picture("coverUrl", "ORGANIZER_COVER", "cover photo", 1600)}
      </div>
    </section>
  );
}

function Photos({ profile, setProfile }) {
  const { saving, error, save } = usePictures(setProfile);
  const photos = profile.photos || [];
  const remove = async (url) => {
    if (await askConfirm({ title: "Delete this photo?", confirmLabel: "Delete", danger: true })) save({ removePhoto: url });
  };
  return (
    <section id="photos" className="card flex scroll-mt-20 flex-col gap-3 p-4">
      <div>
        <h2>Photos</h2>
        <p className="text-sm text-muted">Everyone can see these, up to {MOST_PHOTOS}. If a child is in a photo, ask their parents first.</p>
      </div>
      {error && <AlertBanner type="error" title="Not saved" message={error} />}
      <PhotoGallery photos={photos} name={profile.organizationName} onRemove={remove} disabled={saving} />
      {photos.length < MOST_PHOTOS && <ImageUploadField purpose="ORGANIZER_PHOTO" value={null} onChange={(asset) => asset?.url && save({ addPhoto: asset.url })} label="Add photo" allowRemove={false} buttonClassName="btn btn-secondary inline-flex items-center gap-2" />}
    </section>
  );
}

/** Everything on the organisation's profile, each part in its own place. */
export default function ManageOrganizerProfile() {
  const [profile, setProfile] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/organizer/profile", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((data) => {
        if (!live) return;
        if (data?.data?.profile) setProfile(data.data.profile);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  // "Edit" on My Profile names the part, which is only drawn once the details are here.
  const ready = Boolean(profile);
  useEffect(() => {
    if (ready && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  if (failed) return <AlertBanner type="error" title="Your details could not be loaded" message="Refresh the page to try again." />;
  if (!profile) return <div className="skeleton h-40 w-full" />;
  return (
    <div className="space-y-4">
      <LogoAndCover profile={profile} setProfile={setProfile} />
      <Photos profile={profile} setProfile={setProfile} />
      <OrganizationDetailsCard profile={profile} onSaved={setProfile} />
    </div>
  );
}
