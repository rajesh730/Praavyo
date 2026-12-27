import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DeskLibrary from "@/components/desk/DeskLibrary";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { deskLibrary } from "@/lib/desk/desk";

export const metadata = {
  title: "Learn with video",
  description: "Short lessons with questions, and what Praavyo Desk put out before",
};

export default async function StudentLearnPage({ searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const { lesson } = await searchParams;
  return (
    <DashboardLayout>
      <h1 className="sr-only">Learn</h1>
      <DeskLibrary library={await deskLibrary(lesson)} first={lesson} reels student canWrite={!session.user.lifelong} />
    </DashboardLayout>
  );
}
