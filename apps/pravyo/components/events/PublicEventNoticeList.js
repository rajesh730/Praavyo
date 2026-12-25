"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect hydrates the list and subscribes to realtime updates. */

import { useCallback, useEffect, useState } from "react";
import { useNotification } from "@/components/notifications/NotificationSystem";
import DatedRow, { DatedRowText } from "@/components/shared/DatedRow";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

const isForEveryone = (notice) => notice.status === "PUBLISHED" && notice.visibility === "PUBLIC" && !notice.isDeleted && !notice.round;

/** What the organiser tells everyone about an event. A new notice appears while the page is open. */
export default function PublicEventNoticeList({ eventId, initialNotices = [] }) {
  const { info } = useNotification();
  const [notices, setNotices] = useState(initialNotices);
  const [openId, setOpenId] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/events/${eventId}/notices`, { cache: "no-store" }).catch(() => null);
    const payload = await response?.json().catch(() => null);
    if (!response?.ok || !Array.isArray(payload?.notices)) return; // What is shown stays.
    const shown = payload.notices.filter(isForEveryone);
    const fresh = shown.find(({ _id }) => !notices.some((notice) => String(notice._id) === String(_id)));
    if (fresh) info(`New notice: ${fresh.title}`, 5000);
    setNotices(shown);
  }, [eventId, info, notices]);

  useEffect(() => { setNotices(initialNotices); }, [initialNotices]);
  useRealtimeChannel(`event-${eventId}-notices`, load);

  if (notices.length === 0) return null;
  return (
    <section>
      <h2 className="text-base font-semibold text-ink">Notices</h2>
      <ul className="list m-0 mt-2 list-none divide-y divide-line p-0">
        {notices.map(({ _id, title, message, publishedAt }) => (
          <DatedRow key={String(_id)} date={publishedAt}>
            <DatedRowText title={title} text={message} open={openId === _id} onToggle={() => setOpenId(openId === _id ? "" : _id)} />
          </DatedRow>
        ))}
      </ul>
    </section>
  );
}
