"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { X } from "lucide-react";
import PlaceMap from "@/components/public/PlaceMap";
import SocialLinks from "@/components/public/SocialLinks";
import Specialities from "@/components/organizer/Specialities";
import OrganizerContact from "@/components/organizer/OrganizerContact";

/**
 * "By Music Club", which opens who they are and how to reach them. Schools
 * and Praavyo see who to call; a student sees the rest; others read the name.
 */
export default function AboutOrganizer({ id, name, prefix = "By " }) {
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);
  const [organizer, setOrganizer] = useState(null);
  const [error, setError] = useState("");
  if (!name) return null;
  if (!id || !["SCHOOL_ADMIN", "SUPER_ADMIN", "STUDENT"].includes(session?.user?.role)) return <>{prefix}{name}</>;

  async function show() {
    setOpen(true);
    if (organizer) return;
    setError("");
    try {
      const res = await fetch(`/api/organizers/${id}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Please try again.");
      setOrganizer(json.data.organizer);
    } catch (reason) {
      setError(reason.message);
    }
  }

  return (
    <>
      <button type="button" onClick={show} className="-my-2 py-2 text-left font-semibold text-brand-strong underline underline-offset-2">{prefix}{name}</button>
      {open && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={name} onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
          <div className="modal-panel text-left">
            <div className="flex items-start gap-3">
              {organizer?.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={organizer.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-control border border-line bg-white object-contain p-1" />
              )}
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-base">{name}</h2>
                {organizer?.type && <p className="text-sm font-normal text-muted">{organizer.type}</p>}
              </div>
              <button type="button" autoFocus onClick={() => setOpen(false)} className="btn-icon btn-ghost btn-sm" aria-label="Close"><X aria-hidden /></button>
            </div>
            {error ? <p className="mt-3 text-sm font-normal text-danger">{error}</p> : !organizer ? <div className="skeleton mt-3 h-4 w-2/3" /> : (
              <div className="mt-3 space-y-2 text-sm font-normal text-ink">
                {organizer.about && <p className="whitespace-pre-line break-words">{organizer.about}</p>}
                <Specialities names={organizer.specialities} />
                <OrganizerContact organizer={organizer} />
                <SocialLinks pages={organizer.social} />
                <PlaceMap mapUrl={organizer.mapUrl} name={name} address={organizer.location} />
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
