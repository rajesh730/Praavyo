"use client";

import { useState } from "react";
import { ListFilter, Search } from "lucide-react";
import useIsPhone from "@pravyo/ui/useIsPhone";

/**
 * Search and filters over a list, on one line. On a phone the filters open on
 * request. A filter with nothing to choose between is left out.
 *
 *   <ListSearch label="Search students" search={search} onSearch={setSearch} onClear={clear}
 *     selects={[{ name: "All grades", value, onChange, options: [[value, text], …] }]} />
 *
 * `children`: other fields beside the filters, such as dates; `childrenInUse` says
 * how many of them are filled in.
 */
export default function ListSearch({ label, search = "", onSearch, selects = [], onClear, children, childrenInUse = 0 }) {
  const isPhone = useIsPhone();
  const [open, setOpen] = useState(false);
  const offered = selects.filter((select) => select && (select.options.length > 1 || select.value));
  const inUse = offered.filter(({ value }) => value).length + childrenInUse;
  const hasFilters = offered.length > 0 || Boolean(children);
  if (!onSearch && !hasFilters) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {onSearch && (
        <div className="relative min-w-0 flex-1 basis-40">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" aria-label={label} placeholder={isPhone && hasFilters ? "Search" : label} value={search} onChange={(event) => onSearch(event.target.value)} className="input w-full pl-10" />
        </div>
      )}
      {isPhone && hasFilters && (
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`btn ${inUse ? "btn-soft" : "btn-secondary"}`}>
          <ListFilter aria-hidden /> Filters {inUse > 0 && <span className="badge badge-brand">{inUse}</span>}
        </button>
      )}
      {(!isPhone || open) && offered.map(({ name, value, onChange, options }) => (
        <select key={name} aria-label={name} value={value} onChange={(event) => onChange(event.target.value)} className="input w-auto max-w-64 max-sm:min-w-0 max-sm:max-w-none max-sm:flex-1 max-sm:basis-36">
          <option value="">{name}</option>
          {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
        </select>
      ))}
      {(!isPhone || open) && children}
      {(inUse > 0 || search) && <button type="button" onClick={onClear} className="btn btn-ghost">Clear</button>}
    </div>
  );
}
