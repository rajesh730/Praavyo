import connectDB from "@/lib/infrastructure/db";
import { isSelfSignupOpen } from "@/lib/students/independentStudents";
import RegisterChooser from "./RegisterChooser";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Register",
  description: "Register on Praavyo as a school, a student or an organisation.",
};

export default async function RegisterPage() {
  await connectDB();
  return <RegisterChooser studentsCanJoin={await isSelfSignupOpen()} />;
}
