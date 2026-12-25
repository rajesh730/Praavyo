"use client";

/**
 * The kinds worth offering above a list. A kind that is empty, or the same as
 * "ALL", is left out, and with nothing to choose between there are no tabs.
 * `outside`: a kind that "ALL" does not include.
 */
export function usefulTabs(tabs, active) {
  const all = tabs.find(({ key }) => key === "ALL");
  const kinds = tabs.filter((tab) => tab !== all && (tab.key === active || (tab.count > 0 && (tab.outside || tab.count !== all?.count))));
  const offered = [all, ...kinds].filter(Boolean);
  return offered.length > 1 ? offered : [];
}

/** Tabs over a list, each with how many it holds. `dot`: something new inside. */
export default function ListTabs({ label, tabs, active, onChange, className = "" }) {
  const offered = usefulTabs(tabs, active);
  if (offered.length === 0) return null;
  return (
    <div role="tablist" aria-label={label} className={`tabs ${className}`}>
      {offered.map(({ key, label: name, count, dot }) => (
        <button key={key} type="button" role="tab" aria-selected={active === key} onClick={() => onChange(key)} className="tab">
          {name}
          {count > 0 && <span className="font-medium text-muted">{count}</span>}
          {dot && active !== key && <span className="h-2 w-2 rounded-full bg-danger" role="img" aria-label="New" />}
        </button>
      ))}
    </div>
  );
}
