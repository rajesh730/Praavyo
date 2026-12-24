import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Pencil } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import connectDB from "@/lib/infrastructure/db";
import DashboardLayout from "@/components/layout/DashboardLayout";
import OrganizerContact from "@/components/organizer/OrganizerContact";
import OrganizerBoxes from "@/components/organizer/OrganizerBoxes";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { loadOrganizerProfile } from "@/lib/talent/organizerHome";

export const metadata = { title: "My Profile" };

/** The organisation as schools see it. */
export default async function OrganizerProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  await connectDB();
  const organizer = await loadOrganizerProfile(session.user.id);
  if (!organizer) redirect("/login");

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <ProfileHeader
          name={organizer.name}
          logoUrl={organizer.logoUrl}
          subtitle={organizer.type}
          actions={<Link href="/organizer/profile/manage" className="btn btn-primary btn-sm inline-flex items-center gap-1.5"><Pencil aria-hidden size={16} /> Manage profile</Link>}
        />
        <section className="card space-y-3 p-4 text-sm text-ink" aria-label="About and contact">
          {organizer.about
            ? <p className="whitespace-pre-line break-words">{organizer.about}</p>
            : <p className="text-muted">Schools read this before they join. <Link href="/organizer/profile/manage" className="font-semibold text-brand-strong underline">Write what you do</Link></p>}
          <OrganizerContact organizer={organizer} />
        </section>
        <OrganizerBoxes eventCount={organizer.eventCount} lastEvent={organizer.lastEvent} trainingCount={organizer.trainingCount} lastTraining={organizer.lastTraining} />
      </div>
    </DashboardLayout>
  );
}
