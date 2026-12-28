"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import ImageUploadField from "@/components/media/ImageUploadField";
import PersonPhoto from "@/components/profile/PersonPhoto";
import PhotoLock from "@/components/student/PhotoLock";
import { PROFILE_PATH } from "@/lib/students/studentScreens";
import { readJson } from "@/lib/client/readJson";
import { askConfirm } from "@pravyo/ui/dialogs";

/** Add, change or remove the profile photo. At a school a new photo waits for approval. */
export default function StudentPhotoEditor() {
  const { data: session } = useSession();
  const user = session?.user || {};
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/student/photo", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : null))
      .then((payload) => { if (live && payload?.data?.photo) setPhoto(payload.data.photo); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  const send = async (options) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/student/photo", options);
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Your photo could not be saved.");
      setPhoto(payload.data.photo);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (await askConfirm({ title: "Remove your photo?", confirmLabel: "Remove" })) await send({ method: "DELETE" });
  };

  const request = photo?.request;
  const noApproval = user.independent || user.lifelong;
  const hasPhoto = Boolean(photo?.url || request);

  return (
    <section className="card flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-left">
      <PersonPhoto name={user.name} url={request?.status === "PENDING" ? request.url : photo?.url} size={96} />
      <div className="min-w-0 flex-1 space-y-2">
        <h2>Photo</h2>
        {request?.status === "PENDING" && <p className="text-sm text-muted">{noApproval ? "Only you see this photo. Choose it again to put it on your profile." : "Waiting for your school to approve. Only you see this photo until then."}</p>}
        {request?.status === "RETURNED" && <p className="text-sm text-danger">Please choose another photo: {request.reason}</p>}
        {photo?.lock && <><PhotoLock lock={photo.lock} /><Link href={`${PROFILE_PATH}/points`} className="btn btn-primary btn-sm">See how to earn points</Link></>}
        {photo && (hasPhoto || !photo.lock) && (
          <div className="flex flex-wrap items-start justify-center gap-2 sm:justify-start">
            {!photo.lock && <ImageUploadField
              purpose="PROFILE_PHOTO"
              label={hasPhoto ? "Change photo" : "Add a photo"}
              maxEdge={640}
              buttonClassName="btn btn-secondary btn-sm inline-flex items-center gap-2"
              onChange={(asset) => asset && send({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assetId: asset.id }) })}
            />}
            {hasPhoto && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={remove}>Remove</button>}
          </div>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      </div>
    </section>
  );
}
