import { Building2 } from "lucide-react";
import { OrganisationRow } from "@/components/public/Organisations";
import PublicPage from "@/components/public/PublicPage";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { getPublicOrganisations } from "@/lib/public/publicOrganisations";

export const revalidate = 60;
export const metadata = { alternates: { canonical: "/organisations" }, title: "Organisations", description: "Academies, clubs and companies in Nepal that hold events, classes and trainings for students on Praavyo." };

export default async function OrganisationsPage() {
  const organisations = await getPublicOrganisations();
  return (
    <PublicPage active="organisations">
      <PageHeader title="Organisations" />
      {organisations.length === 0
        ? <EmptyState icon={Building2} title="No organisations yet" />
        : <ul className="list m-0 list-none divide-y divide-line p-0">{organisations.map((row) => <OrganisationRow key={row.id} organisation={row} />)}</ul>}
    </PublicPage>
  );
}
