/** Names and their values under each other: `facts` is [[name, value], …]. What is not known is left out. */
export default function FactList({ facts, className = "" }) {
  return (
    <dl className={`m-0 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 ${className}`}>
      {facts.filter((fact) => fact && fact[1]).map(([name, value]) => (
        <div key={name} className="flex items-baseline gap-2">
          <dt className="w-24 shrink-0 text-muted">{name}</dt>
          <dd className="m-0 min-w-0 break-words font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
