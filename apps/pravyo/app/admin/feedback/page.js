import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth/authOptions";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FeedbackInbox from "@/components/feedback/FeedbackInbox";

export const metadata = {
  title: "Feedback - Admin Panel",
  description: "What schools wrote to Praavyo.",
};

export default async function AdminFeedbackPage() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <DashboardLayout>
      <FeedbackInbox platform />
    </DashboardLayout>
  );
}
