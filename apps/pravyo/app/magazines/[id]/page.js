import PublicPage from "@/components/public/PublicPage";
import StudentMagazineIssueReader from "@/components/student/StudentMagazineIssueReader";

export const revalidate = 60;

// Prerender nothing at build; cache each visited magazine on demand.
export async function generateStaticParams() {
  return [];
}

export const metadata = {
  title: "Read School Magazine",
  description: "Read a public school magazine issue",
};

export default async function PublicMagazinePage({ params }) {
  const { id } = await params;
  return (
    <PublicPage active="schools">
      <StudentMagazineIssueReader
        issueId={id}
        apiBasePath="/api/public/magazines"
        backHref="/schools"
        backHrefPattern="/schools/{schoolId}#writings"
        backLabel="Back to the school"
        articleHrefPrefix={`/magazines/${id}/articles/`}
        onPublicPage
      />
    </PublicPage>
  );
}
