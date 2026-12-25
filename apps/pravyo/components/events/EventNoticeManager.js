"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async notice loading. */

import { useCallback, useEffect, useState } from "react";
import { Archive, Bell, Plus, SquarePen } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ListTabs from "@pravyo/ui/listTabs";
import EmptyState from "@/components/shared/EmptyState";
import { NoticeRow } from "@/components/notices/NoticeFeed";
import useShowMore from "@pravyo/ui/showMore";
import { NOTICE_TYPE_NAMES } from "@/lib/events/eventNoticeTypes";

const EMPTY_FORM = { title: "", message: "", type: "GENERAL", status: "" };
const isDraft = (notice) => String(notice.status || "").toUpperCase() !== "PUBLISHED";

/** One notice of an event: the shared notice row, with what its writer can do. */
export function EventNoticeRow({ notice, open, onToggle, onEdit, onRemove, readOnly = false }) {
  return (
    <NoticeRow
      notice={{ ...notice, publishedAt: notice.publishedAt || notice.createdAt, isRead: true }}
      open={open}
      onToggle={onToggle}
      about={NOTICE_TYPE_NAMES[notice.type] || NOTICE_TYPE_NAMES.GENERAL}
      draft={isDraft(notice)}
      menu={readOnly ? null : (
        <OptionsMenu
          label={`More for ${notice.title}`}
          title={notice.title}
          options={[
            { label: "Edit", icon: SquarePen, onSelect: () => onEdit(notice) },
            { label: "Archive", icon: Archive, onSelect: () => onRemove(notice), danger: true },
          ]}
          className="btn-icon btn-ghost btn-sm shrink-0"
        />
      )}
    />
  );
}

export default function EventNoticeManager({ eventId, readOnly = false }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  // The notice being written: null, or its form (with an `_id` when it exists).
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [openedId, setOpenedId] = useState("");
  const [view, setView] = useState("ALL");

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/events/${eventId}/notices`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load notices.");
      setNotices(Array.isArray(data.notices) ? data.notices : []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const drafts = notices.filter(isDraft).length;
  const visible = notices.filter((notice) => view === "ALL" || isDraft(notice) === (view === "DRAFT"));
  const [shown, more] = useShowMore(visible);

  const save = async (status) => {
    try {
      setSaving(true);
      setMessage("");
      const res = await fetch(`/api/events/${eventId}/notices${form._id ? `/${form._id}` : ""}`, {
        method: form._id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: form.title, message: form.message, type: form.type, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to save notice.");
      setMessage(data.message || "Notice saved.");
      setForm(null);
      await fetchNotices();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      const res = await fetch(`/api/events/${eventId}/notices/${removing._id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to delete notice.");
      setMessage(data.message || "Notice archived.");
      await fetchNotices();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setRemoving(null);
    }
  };

  const set = (key) => (change) => setForm((current) => ({ ...current, [key]: change.target.value }));
  const alreadySent = form?.status === "PUBLISHED";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2>{form ? (form._id ? "Edit notice" : "New notice") : "Notices"}</h2>
        {!readOnly && !form && (
          <button type="button" onClick={() => setForm(EMPTY_FORM)} className="btn btn-primary btn-sm">
            <Plus aria-hidden /> New notice
          </button>
        )}
      </div>
      {message && <p role="status" className="rounded-control bg-brand-soft px-3 py-2.5 text-sm font-medium text-brand-strong">{message}</p>}

      {form ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save("PUBLISHED");
          }}
          className="space-y-3"
        >
          <p className="text-sm text-muted">Everyone can read it on the public event page.</p>
          <label className="block">
            <span className="label">Title</span>
            <input required value={form.title} onChange={set("title")} className="input w-full" />
          </label>
          <label className="block">
            <span className="label">Message</span>
            <textarea required rows={5} value={form.message} onChange={set("message")} className="input w-full" />
          </label>
          <label className="block">
            <span className="label">About</span>
            <select value={form.type} onChange={set("type")} className="input w-full sm:w-72">
              {Object.entries(NOTICE_TYPE_NAMES).map(([type, name]) => <option key={type} value={type}>{name}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setForm(null)} className="btn btn-ghost">Cancel</button>
            {!alreadySent && (
              <button type="button" disabled={saving || !form.title.trim() || !form.message.trim()} onClick={() => save("DRAFT")} className="btn btn-secondary">Save as draft</button>
            )}
            <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Saving…" : alreadySent ? "Save" : "Publish"}</button>
          </div>
        </form>
      ) : (
        <>
          <ListTabs
            label="Notices"
            tabs={[
              { key: "ALL", label: "All", count: notices.length },
              { key: "PUBLISHED", label: "Published", count: notices.length - drafts },
              { key: "DRAFT", label: "Drafts", count: drafts },
            ]}
            active={view}
            onChange={setView}
          />
          {loading && notices.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Loading notices…</p>
          ) : visible.length === 0 ? (
            <EmptyState icon={Bell} title="No notices yet" />
          ) : (
            <div>
              <ul className="list m-0 list-none divide-y divide-line p-0">
                {shown.map((notice) => (
                  <EventNoticeRow
                    key={notice._id}
                    notice={notice}
                    open={openedId === notice._id}
                    onToggle={() => setOpenedId(openedId === notice._id ? "" : notice._id)}
                    onEdit={(chosen) => {
                      setMessage("");
                      setForm({ _id: chosen._id, title: chosen.title || "", message: chosen.message || "", type: NOTICE_TYPE_NAMES[chosen.type] ? chosen.type : "GENERAL", status: chosen.status });
                    }}
                    onRemove={setRemoving}
                    readOnly={readOnly}
                  />
                ))}
              </ul>
              {more}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        title="Archive this notice?"
        message={removing ? `"${removing.title}" will no longer be shown.` : ""}
        confirmLabel="Archive"
        tone="danger"
        onClose={() => setRemoving(null)}
        onConfirm={remove}
      />
    </div>
  );
}
