"use client";

import { useEffect } from "react";
import { UserPlus, UsersRound } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import { OpenYours, PeopleRows } from "@/components/chat/FollowButton";
import EmptyState from "@/components/shared/EmptyState";
import StudentSearch from "@/components/student/StudentSearch";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useAnswer from "@/lib/client/useAnswer";
import { setWorkIndicator } from "@/lib/client/workIndicatorsStore";

const LISTS = {
  new: ["fresh", "Nobody new", "Whoever follows you stands here first.", { waits: true, below: true }],
  followers: ["followers", "No followers yet", "Share your ID from My Profile with your friends.", { menu: true, below: true }],
  following: ["following", "You follow nobody yet", "Look under Find.", { plain: true }],
};

/** One list of people, or what to do when it is empty. */
export function ConnectionList({ tab, data, onDone }) {
  const [list, title, hint, button] = LISTS[tab];
  const [shown, more] = useShowMore(data[list], 30);
  return (
    <div className="space-y-4">
      {data.closed && <div className="card p-4"><OpenYours /></div>}
      {shown.length
        ? <section aria-label={title} className="card overflow-hidden"><PeopleRows people={shown} onDone={onDone} {...button} /></section>
        : <EmptyState icon={tab === "following" ? UserPlus : UsersRound} title={title} description={hint} />}
      {more}
      {tab === "followers" && data.blocked.length > 0 && (
        <details className="card overflow-hidden">
          <summary className="min-h-11 cursor-pointer px-4 py-3 font-semibold text-ink">Blocked ({data.blocked.length})</summary>
          <PeopleRows people={data.blocked} onDone={onDone} />
        </details>
      )}
    </div>
  );
}

function MyLists({ tab }) {
  const { answer, error, again } = useAnswer("/api/student/follows?mine=1");
  const data = answer?.data;
  const waiting = data?.fresh.length;
  useEffect(() => { if (waiting !== undefined) setWorkIndicator("student.connections", waiting); }, [waiting]);
  if (error && !data) return <AlertBanner type="error" title="Connections did not open" message={error} />;
  if (!data) return <LoadingState title="Opening connections" message="One moment." />;
  return <ConnectionList key={tab} tab={tab} data={data} onDone={again} />;
}

/** Followers, following and finding people, in one place (owner, 2027-01-02). The tabs stand above it (appNavigation.js). */
export default function Connections({ tab, start }) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">Connections</h1>
      {tab === "find" ? <StudentSearch key={start} start={start} alone /> : <MyLists tab={tab} />}
    </div>
  );
}
