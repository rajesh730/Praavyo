"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Award, ChevronRight, Feather, Globe2, LockKeyhole, Pencil, School, Share2, Sparkles, Target, Trophy } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { readJson } from "@/lib/client/readJson";
import { formatPlacement } from "@/lib/shared/displayFormat";
import { PROFILE_PATH, PROFILE_SECTIONS } from "@/lib/students/studentScreens";
import { showMessage } from "@pravyo/ui/dialogs";

async function load(url) {
  const response = await fetch(url, { cache: "no-store" });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.message || "Could not load your profile.");
  return payload.data;
}

/** The student's own profile: who they are, then one small box per record. */
export default function StudentProfileOverview() {
  const { data: session } = useSession();
  const user = session?.user || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      load("/api/student/history"),
      load("/api/student/public-profile"),
      load("/api/student/photo"),
      load("/api/portfolio"),
    ])
      .then(([history, profile, photo, portfolio]) => live && setData({ history, profile: profile.publicProfile, photo: photo.photo, entries: portfolio.entries }))
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  const { history, profile, photo, entries = [] } = data || {};
  const isPublic = profile?.visibility === "PUBLIC";

  const share = async () => {
    const link = `${window.location.origin}${profile.publicPath}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      await showMessage({ title: "Copy your profile link", value: link });
    }
  };

  const school = history?.journey.find((entry) => entry.status === "CURRENT") || history?.journey[0];
  const [win] = history?.achievements || [];
  const [certificate] = history?.certificates || [];
  const [piece] = history?.writings || [];
  const boxes = [
    ["schools", School, new Set(history?.journey.map((entry) => entry.school)).size, school && `${school.schoolName}, ${school.grade}`, "No school yet"],
    ["achievements", Trophy, history?.achievements.length, win && `${formatPlacement(win.placement)}: ${win.eventTitle || win.title}`, "Your prizes come here"],
    ["certificates", Award, history?.certificates.length, certificate && (certificate.eventTitle || certificate.title), "Your certificates come here"],
    ["writing", Feather, history?.writings.length, piece?.title, "Your published writing comes here"],
    ["portfolio", Sparkles, entries.length, entries[0]?.title, "Add a course, award or project"],
    ["talent", Target, 0, null, "Let opportunities find you"],
  ]
    // Without a school: nothing that needs one, and no empty "My schools".
    .filter(([id, , count]) => !user.independent || (id !== "talent" && (id !== "schools" || count > 0)));

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      <ProfileHeader
        name={history?.student.name || user.name || "Student"}
        photoUrl={photo?.request?.status === "PENDING" ? photo.request.url : photo?.url}
        subtitle={[history?.student.grade, user.schoolName].filter(Boolean).join(" · ")}
        headline={profile?.headline}
        badge={data && (
          <span className={`badge inline-flex items-center gap-1 text-xs ${isPublic ? "badge-success" : "badge-neutral"}`}>
            {isPublic ? <Globe2 aria-hidden size={12} /> : <LockKeyhole aria-hidden size={12} />} {isPublic ? "Public" : "Private"}
          </span>
        )}
        actions={(
          <>
            {isPublic && <button type="button" onClick={share} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Share2 aria-hidden size={16} /> {copied ? "Link copied" : "Share"}</button>}
            <Link href={`${PROFILE_PATH}/manage`} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Pencil aria-hidden size={16} /> Manage profile</Link>
          </>
        )}
      />

      {!data && !error && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3" role="status" aria-label="Loading">
          {boxes.map(([id]) => <div key={id} className="skeleton h-36 rounded-card" />)}
        </div>
      )}
      {data && (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {boxes.map(([id, Icon, count, latest, empty]) => {
            return (
              <li key={id}>
                <Link
                  href={`${PROFILE_PATH}/${id}`}
                  className="card flex h-full min-h-36 flex-col p-4 transition-colors hover:border-brand-line hover:bg-surface-2"
                >
                  <span className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-soft text-brand-strong"><Icon aria-hidden size={20} /></span>
                    {count > 0
                      ? <span className="text-2xl font-semibold tabular-nums text-ink">{count}</span>
                      : <ChevronRight aria-hidden size={18} className="text-subtle" />}
                  </span>
                  <span className="mt-3 block font-semibold text-ink">{PROFILE_SECTIONS[id]}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm text-muted">{latest || empty}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
