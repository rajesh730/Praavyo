import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { Lightbulb } from "lucide-react";
import DeskFeed from "@/components/desk/DeskFeed";
import DashboardLayout from "@/components/layout/DashboardLayout";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { authOptions } from "@/lib/auth/authOptions";
import { deskPosts } from "@/lib/desk/desk";

export const metadata = {
  title: "Praavyo Desk",
  description: "What students see from Praavyo Desk this week",
};

/** Where a school's Praavyo Desk alert opens: the same posts its students see. */
export default async function SchoolDeskPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "SCHOOL_ADMIN") redirect("/");
  const posts = await deskPosts();
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Praavyo Desk" />
        {posts.length ? <DeskFeed posts={posts} canWrite={false} /> : <div className="card"><EmptyState icon={Lightbulb} title="No posts this week" /></div>}
      </div>
    </DashboardLayout>
  );
}
