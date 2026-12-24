"use client";

import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from "react";
import { Image as FaImage } from "lucide-react";
import ImageUploadField from "@/components/media/ImageUploadField";
import OrganizationDetailsCard from "@/components/organizer/OrganizationDetailsCard";
import AlertBanner from "@/components/ui/AlertBanner";

function initialsOf(name) {
  return String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "O";
}

// The organisation's logo: shown on its events (schools, students, manage
// page) and on the certificates it issues.
function OrganizationLogoCard({ profile, setProfile }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const saveLogo = async (logoUrl) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/organizer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Logo could not be saved");
      setProfile(data.data?.profile || { ...profile, logoUrl });
      setMessage({ type: "success", title: logoUrl ? "Logo saved" : "Logo removed", message: logoUrl ? "It now appears on your events and certificates." : "Your initials are shown instead." });
    } catch (error) {
      setMessage({ type: "error", title: "Logo was not saved", message: error.message });
    } finally {
      setSaving(false);
    }
  };

  const name = profile?.organizationName || profile?.name || "Organisation";

  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink">
        <FaImage className="text-muted" />
        Organisation Logo
      </div>
      <p className="mb-4 text-sm text-muted">
        Shown on your events and on the certificates students receive from them.
      </p>
      {message && (
        <div className="mb-4">
          <AlertBanner type={message.type} title={message.title} message={message.message} />
        </div>
      )}
      {!profile ? (
        <p className="text-sm text-muted">Loading...</p>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="shrink-0">
            <p className="mb-2 text-2xs font-semibold text-muted">Logo preview</p>
            <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-card border border-line bg-white">
              {profile.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.logoUrl} alt={`${name} logo`} className="h-full w-full object-contain p-2" />
              ) : (
                <span className="text-2xl font-semibold text-brand-strong">{initialsOf(name)}</span>
              )}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <ImageUploadField
              purpose="ORGANIZER_LOGO"
              value={null}
              onChange={(asset) => asset?.url && saveLogo(asset.url)}
              label={profile.logoUrl ? "Replace logo" : "Upload logo"}
              maxEdge={512}
              quality={0.72}
              allowRemove={false}
            />
            {profile.logoUrl && (
              <button
                type="button"
                disabled={saving}
                onClick={() => saveLogo("")}
                className="btn btn-ghost btn-sm mt-2 text-danger"
              >
                Remove logo
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** The organisation's logo and what schools read about it. */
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

  return (
    <div className="space-y-4">
      {failed && <AlertBanner type="error" title="Your details could not be loaded" message="Refresh the page to try again." />}
      {!failed && <OrganizationLogoCard profile={profile} setProfile={setProfile} />}
      {profile && <OrganizationDetailsCard profile={profile} onSaved={setProfile} />}
    </div>
  );
}
