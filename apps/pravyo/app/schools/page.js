import PublicPage from "@/components/public/PublicPage";
import PublicRegisterLink from "@/components/public/PublicRegisterLink";
import PublicSchoolsDirectory from "@/components/public/PublicSchoolsDirectory";
import StructuredData from "@/components/public/StructuredData";
import PageHeader from "@/components/ui/PageHeader";
import { getPublicSchools } from "@/lib/public/publicSchools";
import { schoolListData } from "@/lib/public/structuredData";

export const metadata = {
  alternates: { canonical: "/schools" },
  title: "Schools",
  description: "Schools in Nepal on Praavyo: their grades, admission, events, results and students' own writing.",
};

export default async function PublicSchoolsPage() {
  const schools = await getPublicSchools();
  return (
    <PublicPage active="schools">
      <StructuredData data={schoolListData(schools)} />
      <PageHeader title="Schools" action={<PublicRegisterLink href="/register/school" size="md">Register your school</PublicRegisterLink>} />
      <PublicSchoolsDirectory schools={schools} />
    </PublicPage>
  );
}
