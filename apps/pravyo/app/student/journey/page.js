import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import StudentProfileOverview from "@/components/student/StudentProfileOverview";

export const metadata = { title: "My Profile" };

/** My Profile. The address stays /student/journey, so older links still work. */
export default async function StudentProfilePage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  // Notifications sent before the sections had their own pages.
  if ((await searchParams)?.section === "talent") redirect("/student/journey/talent");

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        {session.user.lifelong && (
          <AlertBanner type="info" className="mb-4" message="Your school years here are complete. Add a recovery email in Settings → Security so you can always sign in." />
        )}
        <StudentProfileOverview />
      </div>
    </DashboardLayout>
  );
}
