// The one number tile used across roles: the number first, then what it counts.
// Plain presentational component, safe in both server and client components.
const ACCENTS = {
  indigo: "text-brand",
  amber: "text-accent",
  emerald: "text-success",
  purple: "text-brand-strong",
  slate: "text-muted",
};

export default function StatTile({ icon: Icon, label, value, accent = "indigo" }) {
  return (
    <div className="card min-w-0 px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-2xl font-bold tabular-nums text-ink">{value}</p>
        {Icon && <Icon aria-hidden="true" className={`mt-1 text-lg ${ACCENTS[accent] || ACCENTS.indigo}`} />}
      </div>
      <p className="mt-0.5 text-sm leading-snug text-muted">{label}</p>
    </div>
  );
}
