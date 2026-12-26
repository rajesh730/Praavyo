import Link from "next/link";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ImageUp, Pencil, Plus } from "lucide-react";
import { authOptions } from "@/lib/auth/authOptions";
import connectDB from "@/lib/infrastructure/db";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AboutText from "@/components/public/AboutText";
import OrganisationTop from "@/components/public/OrganisationTop";
import PhotoGallery from "@/components/public/PhotoGallery";
import PlaceMap from "@/components/public/PlaceMap";
import PublicShareButton from "@/components/public/PublicShareButton";
import SocialLinks from "@/components/public/SocialLinks";
import { SpecialityGrid } from "@/components/public/SpecialityTiles";
import OrganizerContact from "@/components/organizer/OrganizerContact";
import OrganizerBoxes from "@/components/organizer/OrganizerBoxes";
import { loadOrganizerProfile } from "@/lib/talent/organizerHome";

export const metadata = { title: "My Profile" };
const MANAGE = "/organizer/profile/manage";

/** One part of the profile, with its own way to change it, or to add it when it is empty. */
function Part({ id, title, filled, add, children }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2>{title}</h2>
        {filled && <Link href={`${MANAGE}#${id}`} aria-label={`Edit ${title.toLowerCase()}`} className="btn btn-ghost btn-sm -mr-3 inline-flex items-center gap-1.5"><Pencil aria-hidden size={16} /> Edit</Link>}
      </div>
      {filled ? children : (
        <Link href={`${MANAGE}#${id}`} className="flex min-h-16 items-center justify-center gap-2 rounded-control border border-dashed border-line-strong p-3 text-center font-semibold text-brand-strong"><Plus aria-hidden size={18} className="shrink-0" /> {add}</Link>
      )}
    </section>
  );
}

/** The organisation as schools see it, each part with a place to add or change it. */
export default async function OrganizerProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.error) redirect("/login");
  if (session.user.role !== "ORGANIZER") redirect("/");
  await connectDB();
  const organizer = await loadOrganizerProfile(session.user.id);
  if (!organizer) redirect("/login");
  const { name, about, specialities = [], photos = [], social = {}, mapUrl } = organizer;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <OrganisationTop name={name} logoUrl={organizer.logoUrl} coverUrl={organizer.coverUrl} line={organizer.type}>
          <div className="flex flex-wrap gap-2 max-sm:w-full">
            <Link href={MANAGE} className="btn btn-primary inline-flex items-center gap-1.5 max-sm:w-full"><Pencil aria-hidden size={16} /> Manage profile</Link>
            {(!organizer.logoUrl || !organizer.coverUrl) && <Link href={`${MANAGE}#pictures`} className="btn btn-secondary inline-flex items-center gap-1.5 max-sm:w-full"><ImageUp aria-hidden size={16} /> {organizer.logoUrl ? "Add cover photo" : "Add logo"}</Link>}
            {organizer.isPublic && <PublicShareButton href={`/organisations/${organizer.id}`} title={name} label="Copy public link" className="btn btn-secondary max-sm:w-full" />}
          </div>
        </OrganisationTop>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            <Part id="about" title="About" filled={Boolean(about)} add="Write what you do"><AboutText text={about || ""} /></Part>
            <Part id="speciality" title="Speciality" filled={specialities.length > 0} add="Add what you are good at"><SpecialityGrid names={specialities} /></Part>
            <Part id="photos" title="Photos" filled={photos.length > 0} add="Add photos of your work"><PhotoGallery photos={photos} name={name} /></Part>
            <OrganizerBoxes eventCount={organizer.eventCount} lastEvent={organizer.lastEvent} trainingCount={organizer.trainingCount} lastTraining={organizer.lastTraining} />
          </div>
          <div className="min-w-0 space-y-4">
            <Part id="contact" title="Contact" filled add=""><div className="space-y-3 break-words"><OrganizerContact organizer={organizer} /></div></Part>
            <Part id="social" title="Social media" filled={Object.keys(social).length > 0} add="Add Facebook, Instagram and more"><SocialLinks pages={social} /></Part>
            <Part id="location" title="Location" filled={Boolean(mapUrl)} add="Add your place on the map"><PlaceMap mapUrl={mapUrl} name={name} address={organizer.location} mapClassName="h-64" /></Part>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
