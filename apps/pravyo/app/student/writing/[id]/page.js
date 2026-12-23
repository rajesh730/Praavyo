import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import StudentWritingWorkspace from "@/components/student/StudentWritingWorkspace";

export const metadata = { title: "Write" };

/** The editor on its own page: "new", or the id of the student's own piece. */
export default async function StudentWritingEditorPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/");
  const { id } = await params;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-4xl">
        <StudentWritingWorkspace key={id} editId={id} independent={Boolean(session.user.independent)} />
      </div>
    </DashboardLayout>
  );
}
