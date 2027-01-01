"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Award, ChevronRight, Feather, FileUser, PencilLine, Search } from "lucide-react";
import { StudentsToFollow } from "@/components/chat/FollowButton";
import CareerCover from "@/components/career/CareerCover";
import PersonPhoto from "@/components/profile/PersonPhoto";
import useAnswer from "@/lib/client/useAnswer";
import { PROFILE_PATH } from "@/lib/students/studentScreens";
import { SchoolRow, useEventsToJoin } from "./SchoolRows";

/** On a phone, search is one tap from the first screen. A laptop has it in the top bar. */
export function WallSearch() {
  return (
    <Link href="/student/search" className="flex min-h-11 items-center gap-3 rounded-full border border-line-strong bg-surface px-4 text-muted lg:hidden">
      <Search aria-hidden size={19} className="shrink-0" /> Search friends by name or ID
    </Link>
  );
}

/** Top of the Wall: where a student starts to write. */
export function WriteSomething({ me }) {
  return (
    <Link href="/student/writing/new" className="card flex items-center gap-3 p-3 text-muted transition-colors hover:border-line-strong">
      <PersonPhoto name={me?.name} url={me?.photoUrl} size={44} />
      <span className="flex min-h-11 min-w-0 flex-1 items-center rounded-full border border-line-strong px-4">Write something</span>
      <PencilLine aria-hidden size={22} className="mr-1 shrink-0 text-brand" />
    </Link>
  );
}

const MINE = [
  ["My Writing", "/student/writing", Feather],
  ["Certificates", `${PROFILE_PATH}/certificates`, Award],
  ["My CV", "/student/journey/cv", FileUser],
];

/** Left of the Wall on a laptop: the student's own card. */
export function WallMe({ me }) {
  if (!me) return null;
  return (
    <aside aria-label="Me" className="hidden space-y-4 lg:block">
      <div className="card overflow-hidden text-center">
        <CareerCover className="h-16 w-full" />
        <Link href={PROFILE_PATH} className="relative -mt-9 block px-4 pb-4">
          <PersonPhoto name={me.name} url={me.photoUrl} size={72} className="mx-auto border-4 border-surface" />
          <strong className="mt-2 block text-base text-ink">{me.name}</strong>
          {me.headline && <span className="block text-sm text-muted">{me.headline}</span>}
        </Link>
        <Link href={`${PROFILE_PATH}/direction`} className="block border-t border-line px-4 py-3 text-left text-sm hover:bg-surface-2">
          <span className="block text-muted">{me.dreamLabel}</span>
          <strong className="text-ink">{me.dream || "Add your dream"}</strong>
        </Link>
      </div>
      <div className="list">
        {MINE.map(([label, href, Icon]) => (
          <Link key={href} href={href} className="list-row">
            <Icon aria-hidden="true" />
            <span className="min-w-0 flex-1">{label}</span>
            <ChevronRight aria-hidden="true" />
          </Link>
        ))}
      </div>
    </aside>
  );
}

const WIDE = "(min-width: 1280px)";
const onResize = (change) => {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};

function Card({ title, rows }) {
  if (!rows?.length) return null;
  return (
    <section aria-label={title} className="list">
      <h2 className="px-4 pb-1 pt-3.5 text-base">{title}</h2>
      {rows.slice(0, 3).map((row) => <SchoolRow key={row.href} row={{ ...row, who: "" }} />)}
    </section>
  );
}

function FromSchool() {
  return <Card title="From my school" rows={useAnswer("/api/student/my-school").answer?.data?.fresh} />;
}

function Around({ hasSchool }) {
  const events = useEventsToJoin();
  return (
    <>
      <Card title="Events you can join" rows={events.rows} />
      {hasSchool ? <FromSchool /> : <StudentsToFollow most={3} className="list" />}
    </>
  );
}

/** Right of the Wall. Asked for only on a screen wide enough to show it. */
export function WallAround({ hasSchool }) {
  const wide = useSyncExternalStore(onResize, () => window.matchMedia(WIDE).matches, () => false);
  return <aside aria-label="For you" className="hidden space-y-4 xl:block">{wide && <Around hasSchool={hasSchool} />}</aside>;
}
