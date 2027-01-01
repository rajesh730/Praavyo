"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { ChevronRight, Eye, FileUser, Pencil, Plus, Share2, Star, Target } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import CareerPage from "@/components/career/CareerPage";
import FirstProfileCard from "@/components/student/FirstProfileCard";
import { VISIBILITY_NAMES } from "@/components/student/ProfileVisibility";
import ShareProfileSheet from "@/components/student/ShareProfileSheet";
import PhotoLock from "@/components/student/PhotoLock";
import useAnswer from "@/lib/client/useAnswer";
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
  // The count is said there, so not twice.
  const locked = photo && !photo.url && !photo.request ? photo.lock : null;

  return (
    <div className="space-y-4">
      {page.missing?.length > 0 && <AlertBanner type="error" message={`Some parts could not be loaded: ${page.missing.join(", ")}. Nothing is lost. Try again in a moment.`} />}
      <FirstProfileCard name={page.name} photoUrl={photo?.url || page.photoUrl} onOpened={again} />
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
            <Link href={`${PROFILE_PATH}/preview`} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Eye aria-hidden size={16} /> Preview</Link>
            {isOpen && <button type="button" onClick={() => setSharing(true)} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"><Share2 aria-hidden size={16} /> Share</button>}
          </>
        )}
        steps={steps.length > 0 && (
          <section aria-labelledby="next-steps" className="card p-4 sm:p-5">
            <h2 id="next-steps">Your next steps</h2>
            <p className="text-sm text-muted">Only you see this.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {steps.map((step) => (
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
              <Line href={`${PROFILE_PATH}/cv`} icon={FileUser} title="My CV" text="Ready to download" />
              {points && <Line href={`${PROFILE_PATH}/points`} icon={Star} title={locked || !points.total ? "My points" : plural(points.total, "point")} text="How to earn more" />}
              {!session?.user?.independent && <Line href={`${PROFILE_PATH}/talent`} icon={Target} title="Talent Discovery" text="Let opportunities find you" />}
            </div>
            {locked && <div className="card p-4"><PhotoLock lock={locked} /></div>}
          </div>
        )}
      />
      {sharing && <ShareProfileSheet path={publicPath} name={page.name} everyone={visibility === "PUBLIC"} onClose={() => setSharing(false)} />}
    </div>
  );
}
