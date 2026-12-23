"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Award, Globe2, LockKeyhole, Pencil, School, ShieldCheck, Sparkles } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import ProfileBoxes from "@/components/profile/ProfileBoxes";
import ProfileHeader from "@/components/profile/ProfileHeader";
import PublicShareButton from "@/components/public/PublicShareButton";
import { readJson } from "@/lib/client/readJson";
import { TEACHER_PROFILE_PATH, TEACHER_PROFILE_SECTIONS } from "@/lib/teachers/teacherScreens";

async function load(url) {
  const response = await fetch(url, { cache: "no-store" });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload.message || "Could not load your profile.");
  return payload.data;
}

/** The teacher's own profile: who they are, then one small box per record. */
export default function TeacherProfileOverview() {
  const { data: session } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    Promise.all([load("/api/teacher/journey"), load("/api/teacher/certificates"), load("/api/portfolio")])
      .then(([journey, training, portfolio]) => live && setData({ ...journey, certificates: training.certificates || [], entries: portfolio.entries || [] }))
      .catch((reason) => live && setError(reason.message));
    return () => { live = false; };
  }, []);

  const { teacher, schools = [], certificates = [], entries = [] } = data || {};
  const profile = teacher?.publicProfile;
  const isPublic = profile?.visibility === "PUBLIC";
  const now = schools.find((entry) => entry.status === "ACTIVE");
  const boxes = [
    ["schools", School, schools.length, schools[0]?.schoolName || "No school yet"],
    ["certificates", Award, certificates.length, certificates[0]?.title || "Trainings you complete come here"],
    ["portfolio", Sparkles, entries.length, entries[0]?.title || "Add a course, award or project"],
    ["share", ShieldCheck, 0, "Send your record privately"],
  ];

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" message={error} />}
      <ProfileHeader
        name={teacher?.name || session?.user?.name || "Teacher"}
        subtitle={now ? [now.designation || "Teacher", now.schoolName].join(" · ") : "Teacher"}
        headline={profile?.headline}
        badge={data && (
          <span className={`badge inline-flex items-center gap-1 text-xs ${isPublic ? "badge-success" : "badge-neutral"}`}>
            {isPublic ? <Globe2 aria-hidden size={12} /> : <LockKeyhole aria-hidden size={12} />} {isPublic ? "Public" : "Private"}
          </span>
        )}
        actions={(
          <>
            {isPublic && <PublicShareButton href={profile.publicPath} title="My profile" className="btn btn-secondary btn-sm inline-flex items-center gap-1.5" />}
            <Link href={`${TEACHER_PROFILE_PATH}/manage`} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Pencil aria-hidden size={16} /> Manage profile</Link>
          </>
        )}
      />
      {!error && (
        <ProfileBoxes
          loading={!data}
          boxes={boxes.map(([id, icon, count, text]) => ({ href: `${TEACHER_PROFILE_PATH}/${id}`, icon, title: TEACHER_PROFILE_SECTIONS[id], count, text }))}
        />
      )}
    </div>
  );
}
