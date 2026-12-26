import connectDB from "@/lib/infrastructure/db";
import AuthShell from "@/components/auth/AuthShell";
import StudentSignUpForm from "@/components/student/StudentSignUpForm";
import { ButtonLink } from "@/components/ui/Button";
import { isSelfSignupOpen } from "@/lib/students/independentStudents";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/student/register" },
  title: "Create your student account",
  description: "Join Praavyo as a student and build your own portfolio, with or without your school.",
};

/** Joining without a school. Signing in is the same page for every student. */
export default async function StudentRegisterPage() {
  await connectDB();
  if (await isSelfSignupOpen()) return <StudentSignUpForm />;
  return (
    <AuthShell title="Not open yet" description="Students cannot create their own account yet. If your school uses Praavyo, it gives you your login.">
      <ButtonLink fullWidth href="/student/login">Go to student sign in</ButtonLink>
    </AuthShell>
  );
}
