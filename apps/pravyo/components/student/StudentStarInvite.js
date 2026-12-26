import Link from "next/link";
import { Star } from "lucide-react";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

/** Home: how this student gets onto Praavyo's home page. `profilePublic` matters only without a school. */
export default function StudentStarInvite({ independent, profilePublic }) {
  const profileFirst = independent && !profilePublic;
  const how = independent
    ? (profileFirst ? "Make your profile public and write this week." : "Write something public this week.")
    : "Write this week. Your school chooses what everyone can read.";
  return (
    <section className="card flex items-center gap-4 p-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-warning-soft text-warning"><Star aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base">Your name on Praavyo&apos;s home page</h2>
        <p className="text-sm text-muted">{how}</p>
        <Link href={profileFirst ? `${PROFILE_PATH}/manage` : "/student/writing"} className="btn btn-primary btn-sm mt-3">{profileFirst ? "Open my profile" : "Write"}</Link>
      </div>
    </section>
  );
}
