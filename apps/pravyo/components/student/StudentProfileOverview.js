"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ChevronDown, ChevronRight, Eye, FileUser, Pencil, Plus, Share2, Star, Target } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import CareerPage from "@/components/career/CareerPage";
import FirstProfileCard from "@/components/student/FirstProfileCard";
import { VISIBILITY_NAMES } from "@/components/student/ProfileVisibility";
import ShareProfileSheet from "@/components/student/ShareProfileSheet";
import PhotoLock from "@/components/student/PhotoLock";
import useAnswer from "@/lib/client/useAnswer";
import { isYoungStudent } from "@/lib/students/screenLooks";
import { plural } from "@/lib/shared/plural";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

const Line = ({ href, icon: Icon, title, text }) => (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
      <Icon aria-hidden size={20} className="shrink-0 text-body" />
      <span className="min-w-0 flex-1"><span className="block font-semibold text-ink">{title}</span><span className="block text-sm text-muted">{text}</span></span>
      <ChevronRight aria-hidden size={18} className="shrink-0 text-subtle" />
    </Link>
);

/** My Profile: the student's career page, with what only they see around it. */
export default function StudentProfileOverview() {
  const { data: session } = useSession();
  const { answer, error, again } = useAnswer("/api/student/career");
  // Each on its own: the page stays whole when one of them fails.
  const photo = useAnswer("/api/student/photo").answer?.data.photo;
  const points = useAnswer("/api/student/points").answer?.data;
  const [sharing, setSharing] = useState(false);

  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading your profile" />;

  const { page, steps = [], visibility, publicPath } = answer.data;
  const isOpen = visibility !== "PRIVATE";
  const { icon: Who, name: who } = VISIBILITY_NAMES[visibility];
  // Up to about 14 years: one thing to do, two buttons, and the rest folded away.
  const young = isYoungStudent(page.grade);
  const shownSteps = young ? steps.slice(0, 1) : steps;
  const later = (
    <>
      <Line href={`${PROFILE_PATH}/cv`} icon={FileUser} title="My CV" text="Ready to download" />
      {!session?.user?.independent && <Line href={`${PROFILE_PATH}/talent`} icon={Target} title="Talent Discovery" text="Let opportunities find you" />}
    </>
  );
  // The count is said there, so not twice.
  const locked = photo && !photo.url && !photo.request ? photo.lock : null;

  return (
    <div className="space-y-4">
      {page.missing?.length > 0 && <AlertBanner type="error" message={`Some parts could not be loaded: ${page.missing.join(", ")}. Nothing is lost. Try again in a moment.`} />}
      <FirstProfileCard name={page.name} photoUrl={photo?.url || page.photoUrl} small={young} onOpened={again} />
      <CareerPage
        owner
        page={page}
        idNote={!isOpen && page.profileId && "Friends can find you by this ID after you open your profile."}
        photoUrl={photo?.request?.status === "PENDING" ? photo.request.url : photo?.url || page.photoUrl}
        badge={(
          <span className="flex items-center gap-2">
            <Link href={`${PROFILE_PATH}/manage`} className={`badge inline-flex items-center gap-1 text-xs ${isOpen ? "badge-success" : "badge-neutral"}`}>
            <Who aria-hidden size={12} /> {who}
          </Link>
                    </span>
        )}
        actions={(
          <>
            <Link href={`${PROFILE_PATH}/portfolio?add=1`} className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Plus aria-hidden size={16} /> Add</Link>
            <Link href={`${PROFILE_PATH}/manage`} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Pencil aria-hidden size={16} /> Edit</Link>
            {young ? (
              <OptionsMenu label="More for my profile" options={[
                { label: "See what others see", icon: Eye, href: `${PROFILE_PATH}/preview` },
                isOpen && { label: "Share my profile", icon: Share2, onSelect: () => setSharing(true) },
              ]} />
            ) : (
              <>
                <Link href={`${PROFILE_PATH}/preview`} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Eye aria-hidden size={16} /> Preview</Link>
                {isOpen && <button type="button" onClick={() => setSharing(true)} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Share2 aria-hidden size={16} /> Share</button>}
              </>
            )}
          </>
        )}
        steps={shownSteps.length > 0 && (
          <section aria-labelledby="next-steps" className="card p-4 sm:p-5">
            <h2 id="next-steps">{young ? "Do this next" : "Your next steps"}</h2>
            <p className="text-sm text-muted">Only you see this.</p>
            <div className={`mt-3 grid gap-3 ${young ? "" : "sm:grid-cols-2"}`}>
              {shownSteps.map((step) => (
                <div key={step.href} className="flex flex-col items-start justify-between gap-3 rounded-card border border-line p-3.5">
                  <p className="text-ink">{step.text}</p>
                  <Link href={`${PROFILE_PATH}/${step.href}`} className="btn btn-secondary btn-sm">{step.label}</Link>
                </div>
              ))}
            </div>
          </section>
        )}
        aside={(
          <div className="space-y-4">
            <div className="card divide-y divide-line overflow-hidden">
              {!young && later}
              {points && <Line href={`${PROFILE_PATH}/points`} icon={Star} title={locked || !points.total ? "My points" : plural(points.total, "point")} text="How to earn more" />}
            </div>
            {locked && <div className="card p-4"><PhotoLock lock={locked} /></div>}
            {young && (
              <details className="card group overflow-hidden">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">For later <ChevronDown aria-hidden size={18} className="text-subtle transition-transform group-open:rotate-180" /></summary>
                <div className="divide-y divide-line border-t border-line">{later}</div>
              </details>
            )}
          </div>
        )}
      />
      {sharing && <ShareProfileSheet path={publicPath} name={page.name} everyone={visibility === "PUBLIC"} onClose={() => setSharing(false)} />}
    </div>
  );
}
