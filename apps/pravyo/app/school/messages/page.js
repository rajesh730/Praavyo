"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Inbox, Send, Check, X } from "lucide-react";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import DashboardLayout from "@/components/layout/DashboardLayout";
import ListSearch from "@/components/shared/ListSearch";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import SchoolConversation from "@/components/school/SchoolConversation";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import { audienceOptions, reachText } from "@/lib/messaging/messageAudience";
import { schoolMessagesChannel } from "@/lib/messaging/messagingChannels";
import { formatRelativeShort } from "@/lib/parents/parentFormat";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { plural } from "@/lib/shared/plural";

/**
 * Parent messages — one screen for the whole channel.
 *
 * Top: search, All / Unread / Not messaged, and "Write message", which asks
 * who gets it: the whole school (a teacher: their class), one grade, or
 * chosen parents.
 *
 * Left: the people. Every row is a parent + child, whether or not they have
 * written yet, so the same list answers "who is waiting?" and "who do I want
 * to reach?".
 *
 * Right: the open conversation, a composer for a parent with no thread yet,
 * or the group composer. On phones only one side shows at a time.
 *
 * Group sends still arrive as one private thread per parent, so replies
 * never go to a group. Live over SSE — a parent's message appears on its own.
 */


function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export default function SchoolMessagesPage() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const requestedConversationId = searchParams.get("conversation");

  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ messageable: 0, truncated: false, classGrades: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters are remembered until the page is refreshed.
  const isTeacher = session?.user?.role === "TEACHER";
  // ALL = the list. GRADE and CHOOSE = choosing who gets a new message.
  const [scope, setScope] = useState("ALL");
  const [grade, setGrade] = useState("");
  const [allGrades, setGrades] = useState([]);
  const [search, setSearch] = useRememberedState("messages:search", "");
  const [show, setShow] = useRememberedState("messages:show", "ALL");

  // Ticked rows (by guardian link id) for a group message.
  const [picked, setPicked] = useState(() => new Set());
  // undefined = nothing chosen yet (a notification's ?conversation= may pick
  // one); null = the user closed the conversation.
  const [chosenKey, setActiveKey] = useState(undefined);
  const [broadcast, setBroadcast] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const url = new URL("/api/school/messages/people", window.location.origin);
      // "Whole grade" needs a grade; "Choose parents" may narrow to one.
      const useGrade = scope !== "ALL" && grade;
      url.searchParams.set("scope", scope === "GRADE" || useGrade ? "GRADE" : "ALL");
      if (useGrade) url.searchParams.set("grade", grade);
      if (search.trim()) url.searchParams.set("search", search.trim());

      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not load messages");

      setRows(json.data.rows || []);
      setMeta({
        messageable: json.data.messageable || 0,
        truncated: Boolean(json.data.truncated),
        classGrades: json.data.classGrades || null,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [scope, grade, search]);

  useEffect(() => {
    const handle = setTimeout(load, 300);
    return () => clearTimeout(handle);
  }, [load]);

  // The school's grades, for the filter.
  useEffect(() => {
    let active = true;
    fetch("/api/school/grade-structure", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : null))
      .then((data) => active && data && setGrades(data.grades || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // The two panes take exactly the screen height left below the filters, so
  // the reply box is always on screen without scrolling the page. Measured
  // from the top of the document (not the viewport) so it does not change
  // while the page scrolls; set as a CSS variable, no re-render.
  const panesRef = useRef(null);
  useEffect(() => {
    const fit = () => {
      const el = panesRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const height = Math.max(460, Math.round(window.innerHeight - top - 16));
      el.style.setProperty("--pane-h", `${height}px`);
    };
    const frame = window.requestAnimationFrame(fit);
    window.addEventListener("resize", fit);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
    };
  }, [scope, grade, picked.size, status, error]);

  // Live updates are for the school only: the channel carries every class.
  const schoolId = session?.user?.role === "SCHOOL_ADMIN" ? session.user.id : "";
  const channel = schoolId ? schoolMessagesChannel(schoolId) : "";
  const classGrades = isTeacher ? meta.classGrades || [] : null;
  const grades = isTeacher ? classGrades.map((name) => ({ _id: name, name })) : allGrades;

  // A parent's message lands here on its own.
  useRealtimeChannel(channel, load, { enabled: Boolean(schoolId) });
  // A teacher's list checks again every 30 seconds instead.
  useEffect(() => {
    if (!isTeacher) return undefined;
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [isTeacher, load]);

  const counts = useMemo(() => ({
    ALL: rows.length,
    UNREAD: rows.filter((row) => row.unreadCount > 0).length,
    NEW: rows.filter((row) => !row.conversationId).length,
  }), [rows]);

  const visible = useMemo(() => {
    if (show === "UNREAD") return rows.filter((row) => row.unreadCount > 0);
    if (show === "NEW") return rows.filter((row) => !row.conversationId);
    // Waiting-for-a-reply conversations always sit at the top.
    return [...rows].sort((a, b) => (b.unreadCount > 0) - (a.unreadCount > 0));
  }, [rows, show]);
  const [shown, more] = useShowMore(visible, 30);

  // Notifications deep-link to a conversation; it opens once rows load,
  // until the user picks or closes one themselves.
  const deepLinked = requestedConversationId
    ? rows.find((row) => String(row.conversationId || "") === requestedConversationId)?.key || null
    : null;
  const activeKey = chosenKey === undefined ? deepLinked : chosenKey;
  // Derived, not stored: once a first message creates the thread, the row
  // reloads with a conversationId and the panel becomes the live chat.
  const activeRow = rows.find((row) => row.key === activeKey) || null;

  const chooseScope = (next) => {
    setScope(next);
    setPicked(new Set());
    setBroadcast(null);
    setActiveKey(null);
    setGrade("");
    setSearch("");
    setShow("ALL");
  };

  const changeGrade = (value) => {
    setGrade(value);
    setPicked(new Set());
    setBroadcast(null);
    setActiveKey(null);
  };

  const togglePicked = (linkId) => {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(linkId)) next.delete(linkId);
      else next.add(linkId);
      return next;
    });
  };

  if (status === "loading") {
    return (
      <DashboardLayout>
        <LoadingState title="Loading" message="Opening your messages." />
      </DashboardLayout>
    );
  }

  if (!["SCHOOL_ADMIN", "SUPER_ADMIN", "TEACHER"].includes(session?.user?.role)) {
    return (
      <DashboardLayout>
        <AlertBanner type="error" title="School access required" message="Only school staff can read parent messages." />
      </DashboardLayout>
    );
  }

  if (isTeacher && !loading && !error && classGrades.length === 0) {
    return (
      <DashboardLayout>
        <AlertBanner type="info" title="You are not a class teacher" message="Class teachers see the parents of their own class here." />
      </DashboardLayout>
    );
  }

  const gradeName = grades.find((g) => (g.originalValue || g._id) === grade)?.name || grade;
  const choosing = scope === "CHOOSE";
  const pickable = choosing ? visible.filter((row) => row.linkId) : [];
  const allPicked = pickable.length > 0 && pickable.every((row) => picked.has(row.linkId));

  const openGroup = (target, title) => {
    setBroadcast({ target, title });
    setActiveKey(null);
  };

  // Counted from the list, so only known while the list has everyone in it.
  const reach = search.trim() || meta.truncated ? null : meta.messageable;
  const reachWords = reachText({ scope, grade: grade && gradeName, reach, picked: picked.size });
  const writeTo = (next) => (next === "ALL"
    ? openGroup({ scope: "ALL" }, isTeacher ? "Message to my class" : "Message to the whole school")
    : chooseScope(next));
  const writeToChosen = () => (choosing
    ? openGroup({ linkIds: Array.from(picked) }, `Message to ${reachWords}`)
    : openGroup({ grade }, `Message to all parents of ${gradeName}`));

  const paneOpen = Boolean(broadcast || activeRow);
  const needsGrade = scope === "GRADE" && !grade;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-4">
        {/* The tabs above already name the screen. */}
        <h1 className={isTeacher ? "" : "sr-only"}>Parent messages</h1>

        {scope === "ALL" ? (
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><ListSearch label="Search parent or student" search={search} onSearch={setSearch} onClear={() => setSearch("")} /></div>
            <OptionsMenu
              label="Write message"
              title="Who gets it?"
              className="btn btn-primary"
              options={audienceOptions({ isTeacher, reach }).map((option) => ({ ...option, onSelect: () => writeTo(option.scope) }))}
            >
              <Send aria-hidden /> Write message
            </OptionsMenu>
          </div>
        ) : (
          <div className="card space-y-3 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base">{choosing ? "Tick the parents who get the message" : "Message to one grade"}</h2>
              <button type="button" onClick={() => chooseScope("ALL")} aria-label="Cancel" className="btn-icon btn-ghost btn-sm"><X aria-hidden /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              {choosing && (
                <div className="min-w-0 flex-1 basis-48"><ListSearch label="Search parent or student" search={search} onSearch={setSearch} onClear={() => setSearch("")} /></div>
              )}
              {(!isTeacher || grades.length > 1) && (
                <select value={grade} onChange={(event) => changeGrade(event.target.value)} className="input w-auto max-sm:flex-1" aria-label="Grade">
                  <option value="">{choosing ? "All grades" : "Choose a grade"}</option>
                  {grades.map((g) => <option key={g._id} value={g.originalValue || g._id}>{g.name}</option>)}
                </select>
              )}
              <button type="button" disabled={!reachWords} onClick={writeToChosen} className={`btn btn-primary max-sm:w-full ${choosing ? "max-lg:hidden" : ""}`}>
                <Send aria-hidden /> {reachWords ? `Write to ${reachWords}` : "Write message"}
              </button>
            </div>
          </div>
        )}

        {scope === "ALL" && (
          <ListTabs
            label="Parents"
            tabs={[{ key: "ALL", label: "All", count: counts.ALL }, { key: "UNREAD", label: "Unread", count: counts.UNREAD }, { key: "NEW", label: "Not messaged", count: counts.NEW }]}
            active={show}
            onChange={setShow}
          />
        )}

        {error ? <AlertBanner type="error" title="Could not load" message={error} /> : null}

        <div ref={panesRef} className={`gap-4 ${needsGrade ? "hidden" : "grid"} lg:grid-cols-[minmax(320px,400px)_1fr]`}>
          {/* ---- people ---- */}
          <section className={`card flex flex-col overflow-hidden lg:h-[var(--pane-h,640px)] ${paneOpen ? "hidden lg:flex" : ""} ${choosing && picked.size > 0 ? "mb-20 lg:mb-0" : ""}`}>
            {choosing && pickable.length > 1 && (
              <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5">
                <span className="text-sm font-semibold text-ink">{picked.size > 0 ? `${picked.size} chosen` : `${pickable.length} parents`}</span>
                <button type="button" onClick={() => setPicked(allPicked ? new Set() : new Set(pickable.map((row) => row.linkId)))} className="btn btn-ghost btn-sm">
                  {allPicked ? "Clear" : `Choose all ${pickable.length}`}
                </button>
              </div>
            )}

            {loading ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3].map((index) => <div key={index} className="h-16 animate-pulse rounded-card bg-surface-2" />)}
              </div>
            ) : visible.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Inbox aria-hidden className="mx-auto text-subtle" size={28} />
                <p className="mt-3 font-semibold text-ink">
                  {search.trim() ? "Nobody has this name" : show === "UNREAD" ? "Nothing unread" : show === "NEW" ? "Everyone has a conversation" : "No parents yet"}
                </p>
              </div>
            ) : (
              <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              <ul className="divide-y divide-line">
                {shown.map((row) => (
                  <PersonRow
                    key={row.key}
                    row={row}
                    selectable={choosing}
                    query={search.trim()}
                    active={activeKey === row.key}
                    picked={Boolean(row.linkId && picked.has(row.linkId))}
                    onPick={() => togglePicked(row.linkId)}
                    onOpen={() => {
                      setActiveKey(row.key);
                      setBroadcast(null);
                    }}
                  />
                ))}
              </ul>
              {more && <div className="px-3 pb-3">{more}</div>}
              </div>
            )}

            {meta.truncated ? (
              <p className="border-t border-line px-4 py-2 text-xs text-warning">
                These are the first 150. Search for the others.
              </p>
            ) : null}
          </section>

          {/* ---- conversation / composer ---- */}
          <section className={`card flex-col overflow-hidden lg:static lg:z-auto lg:h-[var(--pane-h,640px)] ${paneOpen ? "fixed inset-0 z-[60] flex h-[100dvh] rounded-none border-0 lg:rounded-card lg:border" : "hidden lg:flex"}`}>
            {broadcast ? (
              <Composer
                key={broadcast.title}
                title={broadcast.title}
                subtitle="Each parent gets it privately; no parent sees another's reply."
                target={broadcast.target}
                onCancel={() => setBroadcast(null)}
                onSent={() => {
                  setBroadcast(null);
                  setPicked(new Set());
                  load();
                }}
              />
            ) : activeRow?.conversationId ? (
              <SchoolConversation
                key={activeRow.conversationId}
                conversationId={activeRow.conversationId}
                channel={channel}
                version={activeRow.lastMessageAt}
                onReplied={load}
                onClose={() => setActiveKey(null)}
              />
            ) : activeRow ? (
              <Composer
                key={activeRow.key}
                title={activeRow.guardianName}
                subtitle={`${activeRow.relationship} of ${activeRow.studentName}${activeRow.grade ? `\u00a0· ${activeRow.grade}` : ""}. This starts your conversation.`}
                target={{ linkId: activeRow.linkId }}
                warning={activeRow.connected ? "" : "This parent has not signed in to Praavyo yet. The message waits until they use their Parent Access Card."}
                onCancel={() => setActiveKey(null)}
                onSent={load}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-soft text-brand"><Inbox aria-hidden size={26} /></span>
                <p className="mt-4 font-semibold text-ink">Choose a parent to read and reply</p>
              </div>
            )}
          </section>
        </div>
      </div>

      {choosing && picked.size > 0 && !paneOpen ? (
        <div className="fixed inset-x-0 z-40 border-t border-brand-line bg-surface px-4 py-3 shadow-pop lg:hidden"
          style={{ bottom: "calc(var(--tabbar-h) + env(safe-area-inset-bottom))" }}>
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <button type="button" onClick={writeToChosen} className="btn btn-primary flex-1">
              <Send aria-hidden /> Write to {reachWords}
            </button>
          </div>
        </div>
      ) : null}
    </DashboardLayout>
  );
}

/**
 * A name with the searched part marked — the same rule as the server: it
 * matches at the start of the name or of a later word, never mid-word.
 */
function Match({ text, query }) {
  const value = String(text || "");
  const q = String(query || "").trim();
  if (!q) return value;
  const lower = value.toLowerCase();
  const needle = q.toLowerCase();
  let at = -1;
  for (let i = 0; i <= lower.length - needle.length; i += 1) {
    if ((i === 0 || /\s/.test(lower[i - 1])) && lower.startsWith(needle, i)) {
      at = i;
      break;
    }
  }
  if (at < 0) return value;
  return (
    <>
      {value.slice(0, at)}
      <mark className="rounded-sm bg-warning-soft px-0.5 font-bold text-ink">{value.slice(at, at + q.length)}</mark>
      {value.slice(at + q.length)}
    </>
  );
}

/** One parent + child. The tick on the left adds them to a group message. */
function PersonRow({ row, selectable, query, active, picked, onPick, onOpen }) {
  const { calendar } = useCalendarPreference();
  const unread = row.unreadCount > 0;
  // Unread rows: a blue bar on the left, a tinted background, bold text and
  // a "New" badge — readable at a glance, and not by colour alone.
  const tone = active
    ? "bg-brand-soft"
    : unread
      ? "bg-brand-soft/60"
      : "";
  return (
    <li className={`relative flex items-stretch ${tone}`}>
      {unread ? <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-brand" /> : null}
      {selectable && row.linkId ? (
        <button type="button" onClick={onPick} aria-pressed={picked} aria-label={`Select ${row.guardianName}`}
          className="flex shrink-0 items-center pl-3 pr-1">
          <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-control border ${picked ? "border-brand bg-brand text-white" : "border-line-strong bg-surface"}`}>
            {picked ? <Check size={12} /> : null}
          </span>
        </button>
      ) : selectable ? <span className="w-9 shrink-0" /> : null}

      <button type="button" onClick={onOpen}
        aria-label={unread ? `${row.guardianName}, ${row.unreadCount} unread` : undefined}
        className={`flex min-w-0 flex-1 items-center gap-3 py-3 pr-3 text-left transition-colors hover:bg-surface-2 ${selectable ? "pl-2" : "pl-4"}`}>
        <span aria-hidden className="relative shrink-0">
          <span className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold ${unread ? "bg-brand text-white ring-2 ring-brand-line ring-offset-2 ring-offset-surface" : "bg-surface-2 text-muted"}`}>
            {initials(row.guardianName)}
          </span>
          {unread ? <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-surface bg-danger" /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate ${unread ? "text-base font-bold text-ink" : "text-sm font-semibold text-ink"}`}><Match text={row.guardianName} query={query} /></span>
            {row.lastMessageAt ? (
              <span className={`shrink-0 text-2xs ${unread ? "font-bold text-brand" : "text-muted"}`}>{formatRelativeShort(row.lastMessageAt, "en", calendar)}</span>
            ) : null}
          </span>
          <span className="block truncate text-xs text-muted">
            {row.relationship} of <span className="font-medium text-ink"><Match text={row.studentName} query={query} /></span>{row.grade ? `\u00a0· ${row.grade}` : ""}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className={`min-w-0 flex-1 truncate text-xs ${unread ? "font-semibold text-ink" : "text-muted"}`}>
              {row.conversationId ? (
                <>
                  {row.lastMessageSenderType === "STAFF" ? "You: " : ""}
                  {row.subject ? <strong>{row.subject}{row.preview ? " — " : ""}</strong> : null}
                  {row.preview}
                </>
              ) : (
                <span className="italic text-subtle">{row.connected ? "No messages yet" : "Not signed in yet"}</span>
              )}
            </span>
            {unread ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-2xs font-bold text-white">
                New <span className="rounded-full bg-white/25 px-1">{row.unreadCount}</span>
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * Write and send — to one parent, or to a whole group.
 *
 * Deliberately not a Notice: notices carry read receipts, acknowledgement and
 * consent. Using them for "the bus is late" teaches parents to skim the channel
 * that also carries school closures.
 */
function Composer({ title, subtitle, target, warning = "", onSent, onCancel }) {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const send = async () => {
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/school/guardians/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, message, ...target }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not send");
      setResult(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (result) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-success-soft text-success"><Check aria-hidden size={28} /></span>
        <p className="mt-4 text-lg font-semibold text-ink">Sent to {plural(result.sent, "parent")}</p>
        {result.notConnected > 0 ? (
          <p className="mt-3 max-w-sm rounded-card bg-warning-soft px-4 py-3 text-sm text-warning">
            {result.notConnected} of them have not signed in to Praavyo yet. They will see it once they use their Parent Access Card.
          </p>
        ) : null}
        <button type="button" onClick={onSent} className="btn btn-primary mt-5">Done</button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-sm text-muted">{subtitle}</p>
        </div>
        <button type="button" onClick={onCancel} aria-label="Close" className="btn-icon btn-ghost btn-sm -mr-1">
          <X aria-hidden size={20} />
        </button>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {warning ? <p className="rounded-card bg-warning-soft px-4 py-3 text-sm text-warning">{warning}</p> : null}

        <label className="block">
          <span className="text-sm font-semibold text-ink">Subject <span className="font-normal text-muted">(optional)</span></span>
          <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Sports day on Friday"
            maxLength={200} className="input mt-1.5 w-full" />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-ink">Message</span>
          <textarea rows={7} value={message} onChange={(e) => setMessage(e.target.value)}
            placeholder="Write in simple words — most parents read this on a phone."
            className="input mt-1.5 w-full leading-relaxed" />
        </label>

        <p className="text-xs text-muted">
          Need a read receipt, an acknowledgement or a parent&apos;s permission? Publish a <strong className="text-ink">Notice</strong> instead.
        </p>

        {error ? <p className="rounded-card bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p> : null}
      </div>

      <footer className="flex shrink-0 justify-end gap-2 border-t border-line px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 lg:pb-3">
        <button type="button" onClick={onCancel} className="btn btn-ghost">Cancel</button>
        <button type="button" onClick={send} disabled={sending || !message.trim()} className="btn btn-primary inline-flex flex-1 items-center justify-center gap-2 sm:flex-none">
          <Send aria-hidden size={14} /> {sending ? "Sending…" : "Send message"}
        </button>
      </footer>
    </div>
  );
}
