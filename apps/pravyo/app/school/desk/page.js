import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import DeskFeed from "@/components/desk/DeskFeed";
import DeskLibrary from "@/components/desk/DeskLibrary";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";
import { authOptions } from "@/lib/auth/authOptions";
import { deskLibrary, deskPosts } from "@/lib/desk/desk";

export const metadata = {
  title: "Praavyo Desk",
  description: "What students see from Praavyo Desk",
};

/** Where a school's Praavyo Desk alert opens: what its students have on the Wall, and under it what they have in Learn. */
export default async function SchoolDeskPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "SCHOOL_ADMIN") redirect("/");
  const [posts, library] = await Promise.all([deskPosts(), deskLibrary()]);
  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <PageHeader title="Praavyo Desk" />
        {posts.length > 0 && <DeskFeed posts={posts} canWrite={false} />}
        <h2 className="mb-2 mt-6 text-base">Earlier</h2>
        <DeskLibrary library={library} canWrite={false} />
      </div>
    </DashboardLayout>
  );
}
