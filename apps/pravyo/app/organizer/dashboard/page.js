import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import connectDB from "@/lib/infrastructure/db";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TodayPanel from "@/components/dashboard/TodayPanel";
import AppDate from "@/components/common/AppDate";
import { whenLine } from "@/lib/events/eventWhen";
import ProfileTodo from "@/components/organizer/ProfileTodo";
import { loadOrganizerProfile, nextOrganizerEvent } from "@/lib/talent/organizerHome";

export const metadata = { title: "Home" };

/** Organiser Home: what to do, what is waiting, and the next event. */
export default async function OrganizerHomePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  await connectDB();
  const [event, organizer] = await Promise.all([nextOrganizerEvent(session.user.id), loadOrganizerProfile(session.user.id)]);

  return (
    <DashboardLayout>
      <TodayPanel role="ORGANIZER" />
      {event && (
        <section aria-labelledby="next-event" className="mt-5">
          <h2 id="next-event" className="mb-2">Next event</h2>
          <Link href={`/organizer/events/${event.id}/manage`} className="card flex items-center gap-3 p-4 hover:bg-surface-2">
            <span className="min-w-0 flex-1">
              <span className="block break-words font-semibold text-ink">{event.title}</span>
              <span className="block text-sm text-muted"><AppDate value={event.date} />{whenLine(event)}</span>
              {event.joined > 0 && <span className="block text-sm text-ink">{event.joined} {event.joined === 1 ? "student" : "students"} joined</span>}
            </span>
            <ChevronRight aria-hidden size={18} className="shrink-0 text-subtle" />
          </Link>
        </section>
      )}
      {organizer?.isPublic && <ProfileTodo organizer={organizer} />}
    </DashboardLayout>
  );
}
