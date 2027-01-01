import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import WriterView from "@/components/social/WriterView";

export const metadata = { title: "Likes and comments" };

/** One of the student's own pieces: who liked it, and what readers wrote. */
export default async function WritingReadersPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  return (
    <DashboardLayout>
      <WriterView id={(await params).id} />
    </DashboardLayout>
  );
}
