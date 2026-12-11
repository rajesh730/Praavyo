"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect hydrates the list and subscribes to realtime updates. */

import { useCallback, useEffect, useRef, useState } from "react";
import { useNotification } from "@/components/NotificationSystem";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import AppDate from "@/components/common/AppDate";

// The NotificationProvider is now supplied globally in app/providers.js, so this
// component consumes the toast context directly instead of wrapping its own.
export default function PublicEventNoticeList({
  eventId,
  initialNotices = [],
}) {
  const { info } = useNotification();
  const toastedNoticeIdsRef = useRef(new Set());
  const [notices, setNotices] = useState(initialNotices);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadNotices = useCallback(
    async ({ silent = false, announce = false } = {}) => {
      try {
        if (!silent) {
          setLoading(true);
        }
        setError("");

        const res = await fetch(`/api/events/${eventId}/notices`, {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(payload.message || "Failed to load event notices");
        }

        const nextNotices = Array.isArray(payload.notices) ? payload.notices : [];
        const visibleNotices = nextNotices.filter(
          (notice) =>
            notice.status === "PUBLISHED" &&
            notice.visibility === "PUBLIC" &&
            !notice.isDeleted &&
            !notice.round
        );
        if (announce) {
          const previousIds = new Set(notices.map((notice) => String(notice._id)));
          const newItems = visibleNotices.filter(
            (notice) =>
              !previousIds.has(String(notice._id)) &&
              !toastedNoticeIdsRef.current.has(String(notice._id))
          );
          if (newItems.length > 0) {
            info(`New event notice: ${newItems[0].title}`, 5000);
            toastedNoticeIdsRef.current.add(String(newItems[0]._id));
          }
        }
        setNotices(visibleNotices);
      } catch (loadError) {
        setError(loadError.message || "Failed to load event notices");
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [eventId, info, notices]
  );

  useEffect(() => {
    setNotices(initialNotices);
  }, [initialNotices]);

  useRealtimeChannel(
    `event-${eventId}-notices`,
    useCallback(() => {
      void loadNotices({ silent: true, announce: true });
    }, [loadNotices])
  );

  if (notices.length === 0 && !loading && !error) {
    return null;
  }

  return (
    <section className="card p-3">
      <div className="mb-5">
        <h2 className="font-semibold text-ink">Event Notices</h2>
        <p className="mt-2 text-sm text-muted">
          Public updates tied directly to this event.
        </p>
      </div>

      {loading && notices.length === 0 ? (
        <p className="text-sm text-muted">Loading notices...</p>
      ) : error ? (
        <div className="rounded-card border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          {error}
        </div>
      ) : (
        <div className="space-y-4">
          {notices.map((notice) => (
            <article
              key={String(notice._id)}
              className="card p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-brand text-xs">
                  {String(notice.type || "GENERAL").replaceAll("_", " ")}
                </span>
                {notice.publishedAt && (
                  <span className="text-xs font-semibold text-muted">
                    <AppDate value={notice.publishedAt} />
                  </span>
                )}
              </div>
              <h3 className="mt-3 font-semibold text-ink">
                {notice.title}
              </h3>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted">
                {notice.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
