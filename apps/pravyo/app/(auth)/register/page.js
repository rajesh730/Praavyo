import connectDB from "@/lib/infrastructure/db";
import { isSelfSignupOpen } from "@/lib/students/independentStudents";
import RegisterChooser from "./RegisterChooser";

export const dynamic = "force-dynamic";

export const metadata = {
  alternates: { canonical: "/register" },
  title: "Register",
  description: "Register on Praavyo, the platform for schools in Nepal, as a school, a student or an organisation.",
};

export default async function RegisterPage() {
  await connectDB();
  return <RegisterChooser studentsCanJoin={await isSelfSignupOpen()} />;
}
