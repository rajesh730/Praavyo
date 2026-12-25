"use client";

import { useCallback, useEffect, useState } from "react";
import { BellOff, CheckCheck } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import EmptyState from "@/components/shared/EmptyState";
import NoticeFeed from "@/components/notices/NoticeFeed";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

/** Every notification of the teacher's bell, newest first, with full text. */
async function fetchNotices() {
  try {
    const res = await fetch("/api/teacher/notifications?limit=100", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { error: data.message || "Could not load notices" };
    return { items: Array.isArray(data.notifications) ? data.notifications : [] };
  } catch {
    return { error: "Could not load notices" };
  }
}

export default function TeacherNoticeList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const apply = useCallback((result) => {
    if (result.error) setError(result.error);
    else {
      setItems(result.items);
      setError("");
    }
    setLoading(false);
  }, []);
  const load = useCallback(() => fetchNotices().then(apply), [apply]);

  useEffect(() => {
    let live = true;
    fetchNotices().then((result) => live && apply(result));
    return () => {
      live = false;
    };
  }, [apply]);
  useRealtimeChannel("teacher-notifications", load);

  const mark = async (body) => {
    await fetch("/api/teacher/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => {});
  };

  // Every copy of a notice that was sent twice is read together.
  const open = async (copies) => {
    const unread = copies.filter((item) => !item.isRead).map(({ id, noticeType }) => ({ id, noticeType }));
    if (!unread.length) return;
    setItems((current) => current.map((row) => (unread.some((item) => item.id === row.id && item.noticeType === row.noticeType) ? { ...row, isRead: true } : row)));
    await mark({ action: "read", notifications: unread });
  };

  const markAll = async () => {
    setItems((current) => current.map((row) => ({ ...row, isRead: true })));
    await mark({ action: "read", allVisible: true });
  };

  if (loading) return <LoadingState title="Loading notices" message="Collecting your school's notices." />;
  if (error) return <AlertBanner type="error" title="Notices unavailable" message={error} />;

  if (items.length === 0) {
    return <EmptyState icon={BellOff} title="No notices yet" description="Notices from your school and updates about your classes appear here." />;
  }

  return (
    <div className="space-y-3">
      {items.some((item) => !item.isRead) && (
        <button type="button" onClick={markAll} className="btn btn-secondary btn-sm">
          <CheckCheck aria-hidden /> Mark all as read
        </button>
      )}
      <NoticeFeed notices={items} ownPage="/teacher/notices" onOpen={open} />
    </div>
  );
}
