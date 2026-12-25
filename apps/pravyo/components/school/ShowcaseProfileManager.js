"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { readJson } from "@/lib/client/readJson";
import ShowcaseForm from "@/components/school/ShowcaseForm";
import AlertBanner from "@/components/ui/AlertBanner";

const EMPTY_SOCIAL_LINKS = {
  facebook: "",
  instagram: "",
  linkedin: "",
  tiktok: "",
  youtube: "",
  twitter: "",
};

const EMPTY_FORM = {
  tagline: "",
  summary: "",
  logoUrl: "",
  bannerImageUrl: "",
  websiteUrl: "",
  motto: "",
  contactEmail: "",
  contactPhone: "",
  socialLinks: { ...EMPTY_SOCIAL_LINKS },
  visibility: "PRIVATE",
};

/** School Profile > Public page: loads it, and saves what the form changes. */
export default function ShowcaseProfileManager() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [profile, setProfile] = useState(EMPTY_FORM);
  // The page is public as last saved, not as chosen just now.
  const [published, setPublished] = useState(false);
  // Without the saved page there is nothing to edit: saving would empty it.
  const [failed, setFailed] = useState(false);

  // Fades out on its own, so a later edit is not shown beside an old "Saved".
  useEffect(() => {
    if (!savedMessage) return undefined;
    const timer = setTimeout(() => setSavedMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [savedMessage]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError("");

      try {
        const profileRes = await fetch("/api/school/showcase-profile", { cache: "no-store" });
        const profileJson = await readJson(profileRes);

        if (!profileRes.ok) {
          throw new Error(profileJson.message || "Failed to load showcase profile");
        }

        const nextProfile = profileJson.data || EMPTY_FORM;
        setProfile({
          tagline: nextProfile.tagline || "",
          summary: nextProfile.summary || "",
          logoUrl: nextProfile.logoUrl || nextProfile.coverImageUrl || "",
          bannerImageUrl: nextProfile.bannerImageUrl || "",
          websiteUrl: nextProfile.websiteUrl || "",
          motto: nextProfile.motto || "",
          contactEmail: nextProfile.contactEmail || "",
          contactPhone: nextProfile.contactPhone || "",
          socialLinks: { ...EMPTY_SOCIAL_LINKS, ...(nextProfile.socialLinks || {}) },
          visibility: nextProfile.visibility || "PRIVATE",
          school:
            typeof nextProfile.school === "string"
              ? nextProfile.school
              : nextProfile.school?._id || nextProfile.school?.id || "",
          schoolName: nextProfile.school?.schoolName || nextProfile.school?.name || "",
        });
        setPublished(nextProfile.visibility === "PUBLIC");
      } catch (loadError) {
        setError(loadError.message);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  const updateSchoolLogo = async (asset) => {
    const previousUrl = profile.logoUrl || "";
    const logoUrl = asset?.url || "";
    setProfile((current) => ({ ...current, logoUrl }));
    setError("");
    setSavedMessage("");

    try {
      const response = await fetch("/api/school/showcase-profile/logo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logoUrl }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(data.message || "Failed to update school logo");
      }
      setProfile((current) => ({
        ...current,
        logoUrl: data.data?.logoUrl || "",
      }));
      setSavedMessage("Logo saved.");
    } catch (logoError) {
      setProfile((current) => ({ ...current, logoUrl: previousUrl }));
      setError(logoError.message || "Failed to update school logo");
    }
  };

  // Saved straight away, like the logo — not held until "Save" is pressed.
  const updateSchoolCover = async (asset) => {
    const previousUrl = profile.bannerImageUrl || "";
    const bannerImageUrl = asset?.url || "";
    setProfile((current) => ({ ...current, bannerImageUrl }));
    setError("");
    setSavedMessage("");

    try {
      const response = await fetch("/api/school/showcase-profile/cover", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bannerImageUrl }),
      });
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(data.message || "Failed to update the cover image");
      }
      setProfile((current) => ({
        ...current,
        bannerImageUrl: data.data?.bannerImageUrl || "",
      }));
      setSavedMessage(bannerImageUrl ? "Cover saved." : "Cover removed.");
    } catch (coverError) {
      setProfile((current) => ({ ...current, bannerImageUrl: previousUrl }));
      setError(coverError.message || "Failed to update the cover image");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSavedMessage("");

    try {
      const payload = {
        tagline: profile.tagline,
        summary: profile.summary,
        bannerImageUrl: profile.bannerImageUrl,
        websiteUrl: profile.websiteUrl,
        motto: profile.motto,
        contactEmail: profile.contactEmail,
        contactPhone: profile.contactPhone,
        socialLinks: profile.socialLinks,
        visibility: profile.visibility,
      };

      const res = await fetch("/api/school/showcase-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.message || "Failed to save showcase profile");
      }

      const saved = data.data;
      setProfile((prev) => ({
        ...prev,
        school:
          typeof saved.school === "string" ? saved.school : saved.school?._id || "",
      }));
      setPublished(payload.visibility === "PUBLIC");
      setSavedMessage("Saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card flex items-center gap-2 p-4 text-muted">
        <LoaderCircle aria-hidden className="animate-spin text-brand-strong" /> Loading...
      </div>
    );
  }

  if (failed) return <AlertBanner type="error" title="Your public page could not be loaded" message={error} />;

  return (
    <ShowcaseForm
      profile={profile}
      published={published}
      saving={saving}
      error={error}
      savedMessage={savedMessage}
      onChange={(change) => setProfile((current) => ({ ...current, ...change }))}
      onLogo={updateSchoolLogo}
      onCover={updateSchoolCover}
      onSubmit={handleSubmit}
    />
  );
}
