import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentDesk from "@/components/desk/StudentDesk";
import KhojWallCard from "@/components/khoj/KhojWallCard";
import FirstProfileCard from "@/components/student/FirstProfileCard";
import SchoolWallFeed from "@/components/student/SchoolWallFeed";
import { WallAround, WallMe, WallSearch, WriteSomething } from "@/components/student/WallSides";
import { khojCard } from "@/lib/khoj/words";
import { wallCard } from "@/lib/students/mySchool";

export const metadata = {
  title: "School Wall",
  description: "Praavyo Desk and writing by students",
};

export default async function StudentSchoolWallPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  if (session.user.role !== "STUDENT") {
    redirect("/");
  }

  const alone = Boolean(session.user.independent);
  // A student who left school never comes here (proxy.js).
  const [me, camp] = await Promise.all([wallCard(session).catch(() => null), khojCard().catch(() => null)]);

  return (
    <DashboardLayout>
      <div className="mx-auto grid max-w-2xl items-start gap-5 lg:max-w-none lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_18rem]">
        <WallMe me={me} />
        <div className="min-w-0 space-y-3">
          {/* Without a school, Connections in the bar below finds people; the Wall starts with writing. */}
          {!alone && <WallSearch />}
          {!alone && <FirstProfileCard name={me?.name} photoUrl={me?.photoUrl} />}
          <WriteSomething me={me} />
          {alone && <FirstProfileCard small />}
          <StudentDesk canWrite />
          <KhojWallCard camp={camp} student />
          <SchoolWallFeed feedLayout surface={session.user.independent ? null : undefined} />
        </div>
        <WallAround hasSchool={!session.user.independent} />
      </div>
    </DashboardLayout>
  );
}
