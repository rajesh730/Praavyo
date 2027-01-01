import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentWritingWorkspace from "@/components/student/StudentWritingWorkspace";
import { deskIdea } from "@/lib/desk/desk";
import { topicToWrite } from "@/lib/khoj/topics";
import connectDB from "@/lib/infrastructure/db";

export const metadata = { title: "Write" };

/**
 * The editor on its own page: "new", or the id of the student's own piece.
 * `?desk=`: the Praavyo Desk post a new piece answers. `?topic=`: the Khoj
 * research topic it adds to, or "new" to start one.
 */
export default async function StudentWritingEditorPage({ params, searchParams }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const { id } = await params;
  const { desk, topic: wanted } = await searchParams;
  const idea = id === "new" ? await deskIdea(desk).catch(() => null) : null;
  let topic = null;
  if (id === "new" && wanted === "new") topic = { id: "new" };
  else if (id === "new" && wanted) {
    await connectDB();
    topic = await topicToWrite(session, String(wanted)).catch(() => null);
    // Closed or gone meanwhile: the topic's page says so.
    if (!topic) redirect(`/student/khoj/research/${encodeURIComponent(String(wanted))}`);
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <StudentWritingWorkspace key={id} editId={id} idea={idea} topic={topic} independent={Boolean(session.user.independent)} />
      </div>
    </DashboardLayout>
  );
}
