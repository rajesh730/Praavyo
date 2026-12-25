"use client";

import { useState } from "react";
import { Bell, Search } from "lucide-react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import EmptyState from "@/components/shared/EmptyState";
import NoticeFeed from "@/components/notices/NoticeFeed";
import { getNotificationTypeLabel } from "@/components/notifications/NotificationUi";
import useNotificationInbox from "@/lib/client/useNotificationInbox";

const OWN_PAGE = "/school/dashboard?tab=notices&section=received";

/** What Praavyo, event organisers and the magazine desk send to the school. */
export default function SchoolNoticeBoard() {
  // Remembered until the page is refreshed.
  const [chosenType, setChosenType] = useRememberedState("notice-board:type", "ALL");
  const [search, setSearch] = useState("");
  const { loading, error, notifications } = useNotificationInbox({
    listUrl: "/api/school/notifications",
    readUrl: "/api/school/notifications/read",
    limit: 100,
    realtimeChannel: "school-notifications",
    markVisibleOnLoad: true,
  });

  if (loading) return <div className="space-y-3" aria-busy="true">{[1, 2, 3].map((row) => <div key={row} className="skeleton h-24" />)}</div>;
  if (error) return <EmptyState icon={Bell} title="Unable to load notices" description={error} />;
  if (notifications.length === 0) return <EmptyState icon={Bell} title="No notices yet" description="Praavyo and event notices appear here." />;

  const types = [...new Set(notifications.map((notice) => notice.noticeType))];
  const type = types.includes(chosenType) ? chosenType : "ALL";
  const query = search.trim().toLowerCase();
  const found = notifications.filter((notice) =>
    (type === "ALL" || notice.noticeType === type) &&
    (!query || `${notice.title} ${notice.message} ${notice.event?.title || ""}`.toLowerCase().includes(query)));

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} aria-hidden />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" aria-label="Search received notices" className="input w-full pl-9" />
        </div>
        {types.length > 1 && (
          <select value={type} onChange={(event) => setChosenType(event.target.value)} aria-label="Type" className="input w-32 shrink-0 sm:w-44">
            <option value="ALL">All types</option>
            {types.map((value) => <option key={value} value={value}>{getNotificationTypeLabel(value)}</option>)}
          </select>
        )}
      </div>
      {found.length === 0
        ? <EmptyState icon={Bell} title="No notices match" />
        : <NoticeFeed key={`${type}-${query}`} notices={found} ownPage={OWN_PAGE} />}
    </div>
  );
}
