import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import CareerPage from "@/components/career/CareerPage";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FollowButton from "@/components/chat/FollowButton";
import MessageButton from "@/components/chat/MessageButton";
import OrganiserActions from "@/components/people/OrganiserActions";
import EmptyState from "@/components/shared/EmptyState";
import { authOptions } from "@/lib/auth/authOptions";
import { messageState } from "@/lib/chat/chat";
import { followNumbers, followState } from "@/lib/chat/follows";
import connectDB from "@/lib/infrastructure/db";
import { CAREER_FIELDS, loadCareerPage } from "@/lib/portfolio/careerPage";
import { ON_PRAAVYO_ROLES, ON_PRAAVYO_STUDENT } from "@/lib/public/publicStudent";
import { isOnPraavyo } from "@/lib/public/signedInReader";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { profileIdOf } from "@/lib/students/profileId";
import { isTalentProfileDiscoverable } from "@/lib/talent/talentDiscovery";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import Student from "@/models/Student";
import "@/models/User";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student profile", robots: { index: false, follow: false } };

/** What an organiser can do here: call the parent of a student without a school, or invite through the school. */
async function invitation(student) {
  if (student.status === "INDEPENDENT") return { studentId: String(student._id) };
  const talent = await StudentTalentProfile.findOne({ student: student._id }).lean();
  const area = talent?.categories?.[0];
  return area && isTalentProfileDiscoverable(talent, student) ? { profileId: String(talent._id), category: area.category, item: area.item } : {};
}

/** A student's career page, for people who are signed in to Praavyo. */
export default async function PersonPage({ params }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  if (!ON_PRAAVYO_ROLES.includes(session.user.role)) redirect("/");
  const { id } = await params;
  await connectDB();
  const valid = mongoose.isValidObjectId(id);
  if (valid && session.user.role === "STUDENT" && await Student.exists({ ...buildOwnRecordsLookupForSession(session), _id: id })) redirect("/student/journey/preview");

  const student = valid && await isOnPraavyo(session)
    ? await Student.findOne({ ...ON_PRAAVYO_STUDENT, _id: id }).select(CAREER_FIELDS).populate("school", "schoolName").lean()
    : null;
  if (student) student.profileId = await profileIdOf(student);
  const follow = student && await followState(session, student);
  // Whoever blocked this reader looks closed to them; whom they blocked themselves can be let in again.
  const page = student && !["BLOCKED", "CLOSED"].includes(follow?.state) ? { ...await loadCareerPage(student), follow: await followNumbers(student) } : null;
  const message = page && await messageState(session, student, follow?.state === "CONNECTED");
  const write = message && <MessageButton person={id} why={message.why} />;
  const actions = page && (session.user.role === "ORGANIZER" ? <OrganiserActions {...await invitation(student)} /> : follow ? <FollowButton person={id} name={page.name} start={follow.state} menu plain refresh>{write}</FollowButton> : write);
  return (
    <DashboardLayout>
      {page ? (
        <CareerPage page={page} signedIn actions={actions} />
      ) : follow?.state === "BLOCKED" ? (
        <div className="card mx-auto max-w-xl"><EmptyState icon={LockKeyhole} title={`You blocked ${student.name}`} action={<FollowButton person={id} name={student.name} start="BLOCKED" refresh />} /></div>
      ) : (
        <div className="card mx-auto max-w-xl"><EmptyState icon={LockKeyhole} title="This profile is not open" description="The student decides who can see it." /></div>
      )}
    </DashboardLayout>
  );
}
