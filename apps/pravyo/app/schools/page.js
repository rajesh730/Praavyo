import PublicPage from "@/components/public/PublicPage";
import PublicRegisterLink from "@/components/public/PublicRegisterLink";
import PublicSchoolsDirectory from "@/components/public/PublicSchoolsDirectory";
import PageHeader from "@/components/ui/PageHeader";
import { getPublicSchools } from "@/lib/public/publicSchools";

export const metadata = {
  title: "Schools",
  description: "Find a school on Praavyo and see what its students do.",
};

export default async function PublicSchoolsPage() {
  return (
    <PublicPage active="schools">
      <PageHeader title="Schools" action={<PublicRegisterLink href="/register/school" size="md">Register your school</PublicRegisterLink>} />
      <PublicSchoolsDirectory schools={await getPublicSchools()} />
    </PublicPage>
  );
}
