"use client";

import { useState } from "react";
import useIsPhone from "@pravyo/ui/useIsPhone";
import { ListFilter as FaFilter, Search as FaSearch } from "lucide-react";

function formatOption(value) {
  return String(value || "").replaceAll("_", " ");
}

export default function EventFilterBar({
  tabs,
  activeFilter,
  onFilterChange,
  search,
  onSearchChange,
  typeFilter,
  onTypeChange,
  typeOptions = [],
  gradeFilter,
  onGradeChange,
  gradeOptions = [],
  visibilityFilter,
  onVisibilityChange,
  showFilters: showOnDesktop,
  onToggleFilters,
  onClear,
  getNotificationCount,
  onSurfaceSeen,
}) {
  // A phone starts with only the search box; the rest opens on request.
  const isPhone = useIsPhone();
  const [openOnPhone, setOpenOnPhone] = useState(false);
  const showFilters = isPhone ? openOnPhone : showOnDesktop;
  const filtered = Boolean(search || typeFilter || gradeFilter || visibilityFilter);
  return (
    <div className="border-b border-line">
      <div className="scrollbar-hidden flex gap-0 overflow-x-auto sm:flex-wrap sm:px-4">
        {[...tabs].sort((a, b) => (b.key === "ALL") - (a.key === "ALL")).map(({ key, label, icon: Icon, count, surface }) => {
          const showDot =
            Boolean(surface) &&
            Number(getNotificationCount?.(surface) || 0) > 0 &&
            activeFilter !== key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                onFilterChange(key);
                if (surface) onSurfaceSeen?.(surface);
              }}
              className={`relative inline-flex min-h-13 shrink-0 items-center gap-2 px-4 sm:px-5 text-sm font-semibold transition-colors ${
                activeFilter === key
                  ? `text-brand-strong after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:rounded-full after:bg-brand`
                  : "text-ink hover:bg-surface"
              }`}
            >
              <span className="relative inline-flex">
                <Icon />
                {showDot && (
                  <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-danger" />
                )}
              </span>
              {label}
              {count > 0 && (
                <span
                  className={`ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-2xs font-semibold ${
                    activeFilter === key
                      ? "bg-brand-soft text-brand-strong"
                      : "bg-surface-2 text-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        className={`grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-t border-line p-3 sm:p-4 max-xl:[&>select]:order-2 max-xl:[&>select]:col-span-2 ${
          onVisibilityChange
            ? "xl:grid-cols-[minmax(240px,1fr)_150px_150px_150px_auto_auto]"
            : "xl:grid-cols-[minmax(240px,1fr)_180px_180px_auto_auto]"
        }`}
      >
        <div className="relative">
          <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search events..."
            className={`input w-full pl-11 pr-4 transition-colors`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(event) => onTypeChange(event.target.value)}
          className={`input ${
            showFilters ? "" : "hidden"
          }`}
        >
          <option value="">All Types</option>
          {typeOptions.map((type) => (
            <option key={type} value={type}>
              {formatOption(type)}
            </option>
          ))}
        </select>
        <select
          value={gradeFilter}
          onChange={(event) => onGradeChange(event.target.value)}
          className={`input ${
            showFilters ? "" : "hidden"
          }`}
        >
          <option value="">All Grades</option>
          {gradeOptions.map((grade) => (
            <option key={grade} value={grade}>
              {grade}
            </option>
          ))}
        </select>
        {onVisibilityChange && (
          <select
            value={visibilityFilter}
            onChange={(event) => onVisibilityChange(event.target.value)}
            className={`input ${
              showFilters ? "" : "hidden"
            }`}
          >
            <option value="">All Visibility</option>
            <option value="INVITED">School Visible</option>
            <option value="PUBLIC">Public</option>
            <option value="PRIVATE">Private</option>
          </select>
        )}
        <button
          type="button"
          onClick={onClear}
          className={`btn btn-secondary max-xl:order-3 max-xl:col-span-2 ${filtered ? "" : "max-xl:hidden"}`}
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => (isPhone ? setOpenOnPhone(!openOnPhone) : onToggleFilters())}
          aria-expanded={showFilters}
          className="btn btn-secondary inline-flex items-center justify-center gap-2"
        >
          <FaFilter />
          Filters
        </button>
      </div>
    </div>
  );
}
