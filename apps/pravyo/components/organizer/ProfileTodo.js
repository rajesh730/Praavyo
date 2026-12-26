import Link from "next/link";
import { Award, ChevronRight, Image as Picture, Images, ImageUp, MapPin, SquarePen } from "lucide-react";

/** Home: what visitors do not find on the organisation's public profile yet. Nothing once it is complete. */
export default function ProfileTodo({ organizer }) {
  const rows = [
    !organizer.logoUrl && ["Add your logo", ImageUp, "pictures"],
    !organizer.coverUrl && ["Add a cover photo", Picture, "pictures"],
    !organizer.about && ["Write what you do", SquarePen, "about"],
    organizer.specialities.length === 0 && ["Add your speciality", Award, "speciality"],
    !organizer.mapUrl && ["Add your place on the map", MapPin, "location"],
    !organizer.photos?.length && ["Add photos of your work", Images, "photos"],
  ].filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="profile-todo" className="mt-5">
      <h2 id="profile-todo" className="mb-2">Finish your public profile</h2>
      <div className="list">
        {rows.map(([label, Icon, part]) => (
          <Link key={label} href={`/organizer/profile/manage#${part}`} className="list-row">
            <Icon aria-hidden />
            <span className="min-w-0 flex-1">{label}</span>
            <ChevronRight aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
