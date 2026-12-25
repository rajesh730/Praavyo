/** What a visitor must know at a glance: `facts` is [[Icon, name, value], …]. What is not known is left out. */
export default function PublicFacts({ facts }) {
  return (
    <dl className="m-0 mt-5 grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {facts.filter(([, , value]) => value).map(([Icon, name, value]) => (
        <div key={name} className="flex items-start gap-3">
          <Icon aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" />
          <div className="min-w-0 flex-1">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="m-0 break-words font-semibold text-ink">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
