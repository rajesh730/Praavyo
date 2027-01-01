"use client";

import { useEffect, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";
import { MessageSquareText } from "lucide-react";
import { FeedbackRow, feedbackFilters, feedbackTabs, matchingFeedback } from "@/components/feedback/FeedbackRow";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";

// Fewer than this are found faster by looking than by searching.
const FEW = 5;

/**
 * What a school's students, parents and teachers wrote to it, laid out like the
 * inquiries beside it; or, for Super Admin (`platform`), what schools wrote to
 * Praavyo. Opening one marks it reviewed.
 */
export default function FeedbackInbox({ platform = false }) {
  const memory = platform ? "admin-feedback" : "feedback-inbox";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [openId, setOpenId] = useState("");
  const [tab, setTab] = useRememberedState(`${memory}:tab`, "ALL");
  const [from, setFrom] = useRememberedState(`${memory}:from`, "");
  const [grade, setGrade] = useRememberedState(`${memory}:grade`, "");
  const [search, setSearch] = useRememberedState(`${memory}:query`, "");

  useEffect(() => {
    let live = true;
    fetch(platform ? "/api/feedback" : "/api/feedback?scope=inbox", { cache: "no-store" })
      .then(async (res) => {
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload.message || "Could not load feedback");
        if (live) setItems(Array.isArray(payload.feedback) ? payload.feedback : []);
      })
      .catch((loadError) => live && setError(loadError.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [platform]);

  const setItemStatus = (item, status) => change(item, { status });
  const change = async (item, sent) => {
    setBusyId(item.id);
    setError("");
    try {
      const res = await fetch(`/api/feedback/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sent),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not update feedback");
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, status: "REVIEWED", ...sent } : row)));
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setBusyId("");
    }
  };

  const toggle = (item) => {
    const opening = openId !== item.id;
    setOpenId(opening ? item.id : "");
    if (opening && item.status === "NEW") void setItemStatus(item, "REVIEWED");
  };

  // One just opened from "New" stays in sight, although it is new no more.
  const visible = matchingFeedback(items.map((item) => (tab === "NEW" && item.id === openId ? { ...item, status: "NEW" } : item)), { tab, from, grade, search });
  const [shown, more] = useShowMore(visible);
  const clear = () => { setSearch(""); setFrom(""); setGrade(""); };

  if (loading) return <LoadingState title="Loading feedback" />;

  return (
    <div className="space-y-4">
      {/* For a school the tabs above already name the screen. */}
      <h1 className={platform ? "" : "sr-only"}>Feedback</h1>
      {error && <AlertBanner type="error" title="Feedback" message={error} />}
      <ListTabs label="Feedback" tabs={feedbackTabs(items)} active={tab} onChange={(key) => { setTab(key); setOpenId(""); }} />
      {(items.length > FEW || search || from || grade) && (
        <ListSearch label="Search feedback" search={search} onSearch={setSearch} onClear={clear} selects={feedbackFilters({ items, from, grade, onFrom: setFrom, onGrade: setGrade })} />
      )}
      {visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={MessageSquareText}
            title={search || from || grade ? "No feedback matches" : tab === "NEW" ? "No new feedback" : tab === "ARCHIVED" ? "Nothing archived" : "No feedback yet"}
            description={items.length ? "" : platform ? "Schools send it from the menu under their name." : "Students and teachers send it from their Feedback page, parents from the parent app."}
          />
        </div>
      ) : (
        <div>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {shown.map((item) => (
              <FeedbackRow key={item.id} item={item} open={openId === item.id} busy={busyId === item.id} showSchool={platform} onToggle={() => toggle(item)} onStatus={(status) => setItemStatus(item, status)} onAnswer={(answer) => change(item, { answer })} />
            ))}
          </ul>
          {more}
        </div>
      )}
    </div>
  );
}
