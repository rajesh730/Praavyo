import mongoose from "mongoose";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { LockKeyhole, UsersRound } from "lucide-react";
import { PeopleRows } from "@/components/chat/FollowButton";
import DashboardLayout from "@/components/layout/DashboardLayout";
import EmptyState from "@/components/shared/EmptyState";
import { authOptions } from "@/lib/auth/authOptions";
import { followList, followState } from "@/lib/chat/follows";
import { CONNECTIONS_PATH } from "@/lib/chat/followRules";
import connectDB from "@/lib/infrastructure/db";
import { ON_PRAAVYO_ROLES, ON_PRAAVYO_STUDENT } from "@/lib/public/publicStudent";
import { isOnPraavyo } from "@/lib/public/signedInReader";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";
export const metadata = { title: "Followers", robots: { index: false, follow: false } };

/** Who follows a student without a school, and whom they follow, for people who are signed in. */
export default async function FollowersPage({ params, searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!ON_PRAAVYO_ROLES.includes(session.user.role)) redirect("/");
  const { id } = await params;
  const which = (await searchParams).tab === "following" ? "following" : "followers";
  await connectDB();
  const valid = mongoose.isValidObjectId(id);
  if (valid && session.user.role === "STUDENT" && await Student.exists({ ...buildOwnRecordsLookupForSession(session), _id: id })) redirect(`${CONNECTIONS_PATH}?tab=${which}`);
  const student = valid && await isOnPraavyo(session) ? await Student.findOne({ ...ON_PRAAVYO_STUDENT, status: "INDEPENDENT", _id: id }).select("name grade status").lean() : null;
  const closed = !student || ["BLOCKED", "CLOSED"].includes((await followState(session, student))?.state);
  const list = closed ? null : await followList(session, student, which);
  const tab = (name, label) => <Link href={`/people/${id}/followers?tab=${name}`} replace aria-current={which === name ? "page" : undefined} className={`tab ${which === name ? "is-active" : ""}`}>{label}</Link>;
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl space-y-4">
        {list ? (
          <>
            <h1><Link href={`/people/${id}`} className="text-ink">{student.name}</Link></h1>
            <nav aria-label="Followers and following" className="tabs tabs-fill">{tab("followers", `Followers (${list.numbers.followers})`)}{tab("following", `Following (${list.numbers.following})`)}</nav>
            {list.people.length
              ? <div className="card overflow-hidden"><PeopleRows key={which} people={list.people} /></div>
              : <EmptyState icon={UsersRound} title={which === "following" ? "Nobody to show" : "No followers to show"} />}
          </>
        ) : <div className="card"><EmptyState icon={LockKeyhole} title="This profile is not open" description="The student decides who can see it." /></div>}
      </div>
    </DashboardLayout>
  );
}
