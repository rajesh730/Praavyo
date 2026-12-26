import FeatherBanner from "@/components/public/FeatherBanner";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";

/** The top of an organisation's profile, for visitors and for itself: cover, logo, name and what stands beside them. */
export default function OrganisationTop({ name, logoUrl, coverUrl, line, below, children }) {
  return (
    <section className="card overflow-hidden">
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" className="h-32 w-full object-cover sm:h-56" />
      ) : <FeatherBanner className="h-24 sm:h-40" />}
      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <SchoolLogoMark imageUrl={logoUrl} name={name} className="relative -mt-12 h-24 w-24 sm:-mt-16 sm:h-32 sm:w-32" shapeClassName="rounded-card" />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <h1 className="break-words">{name}</h1>
            <p className="mt-1 text-muted">{line}</p>
            {below}
          </div>
          {children}
        </div>
      </div>
    </section>
  );
}
