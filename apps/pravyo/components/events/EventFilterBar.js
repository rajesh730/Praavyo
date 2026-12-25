"use client";

import ListTabs, { usefulTabs } from "@pravyo/ui/listTabs";
import ListSearch from "@/components/shared/ListSearch";
import { eventTypeText } from "@/lib/events/eventBadge";

// Fewer events than this are found faster by looking than by searching.
const FEW = 5;

/** Tabs, search and filters over a list of events. */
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
  visibilityFilter = "",
  onVisibilityChange,
  onClear,
  getNotificationCount,
  onSurfaceSeen,
}) {
  const filtered = Boolean(typeFilter || gradeFilter || visibilityFilter);
  const searchable = Math.max(...tabs.map(({ count }) => count || 0)) > FEW || Boolean(search) || filtered;
  const selects = [
    { name: "All types", value: typeFilter, onChange: onTypeChange, options: typeOptions.map((type) => [type, eventTypeText(type)]) },
    { name: "All grades", value: gradeFilter, onChange: onGradeChange, options: gradeOptions.map((grade) => [grade, grade]) },
    onVisibilityChange && {
      name: "All visibility", value: visibilityFilter, onChange: onVisibilityChange, options: [["INVITED", "School visible"], ["PUBLIC", "Public"], ["PRIVATE", "Private"]],
    },
  ];

  if (!searchable && usefulTabs(tabs, activeFilter).length === 0) return null;
  return (
    <div className="space-y-3">
      <ListTabs
        label="Events"
        tabs={tabs.map((tab) => ({ ...tab, dot: Boolean(tab.surface) && Number(getNotificationCount?.(tab.surface) || 0) > 0 }))}
        active={activeFilter}
        onChange={(key) => {
          onFilterChange(key);
          const { surface } = tabs.find((tab) => tab.key === key) || {};
          if (surface) onSurfaceSeen?.(surface);
        }}
      />
      {searchable && <ListSearch label="Search events" search={search} onSearch={onSearchChange} selects={selects} onClear={onClear} />}
    </div>
  );
}
