import SchoolRegistrationForm from "@/components/auth/SchoolRegistrationForm";

export const metadata = {
  alternates: { canonical: "/register/school" },
  title: "Register your school",
  description: "Put your school on Praavyo: results, notices, events and students' own writing.",
};

export default function RegisterSchoolPage() {
  return <SchoolRegistrationForm />;
}
