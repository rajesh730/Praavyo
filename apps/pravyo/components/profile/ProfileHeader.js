import PersonPhoto from "@/components/profile/PersonPhoto";

/** The top of every profile: photo, name, one line about the person, actions. */
export default function ProfileHeader({ name, photoUrl, subtitle, headline, badge, actions }) {
  return (
    <section className="card flex flex-col items-center gap-4 p-5 text-center sm:flex-row sm:text-left">
      <PersonPhoto name={name} url={photoUrl} size={96} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <h1 className="[overflow-wrap:anywhere]">{name}</h1>
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        {headline && <p className="mt-2 text-sm text-ink">{headline}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap justify-center gap-2">{actions}</div>}
    </section>
  );
}
