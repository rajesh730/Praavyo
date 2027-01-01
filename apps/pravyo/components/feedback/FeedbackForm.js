"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect hydrates the form from persisted feedback state. */

import { useEffect, useState } from "react";
import { Send, Star } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import AlertBanner from "@/components/ui/AlertBanner";
import { translate } from "@/lib/parents/parentI18n";
import AppDate from "@/components/common/AppDate";

const TYPES = ["GENERAL", "BUG", "SUGGESTION", "EXPERIENCE"];
// Everyone else reads English; a parent passes the language they chose.
const english = (key, params) => translate("en", key, params);

const initialForm = {
  type: "GENERAL",
  rating: null,
  title: "",
  message: "",
};

/** One to five stars. Tapping the chosen star again takes the rating away. */
export function RatingStars({ value, onChange, t }) {
  return (
    <div role="group" aria-label={t("feedback.rating")} className="-mx-1.5 flex">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star === value ? null : star)}
          aria-pressed={star === value}
          aria-label={star === 1 && t.locale !== "ne" ? "1 star" : t("feedback.stars", { count: star })}
          className="flex h-11 w-11 items-center justify-center rounded-control hover:bg-surface-2"
        >
          <Star aria-hidden size={26} className={star <= value ? "fill-current text-warning" : "text-subtle"} />
        </button>
      ))}
    </div>
  );
}

/** What this person sent before, newest first. Nothing sent, nothing shown. */
export function SentFeedback({ items, t, student = false }) {
  const [shown, more] = useShowMore(items, 10, (count) => t("common.showMore", { count }));
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2">{student ? "What I wrote" : t("feedback.mine")}</h2>
      <ul className="list">
        {shown.map((item) => (
          <li key={item.id} className="list-row items-start">
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-2">
                {/* A student wrote no title: the message says it once. */}
                <span className="min-w-0 font-semibold">{student ? item.message : item.title}</span>
                <span className="badge badge-brand shrink-0">{t(`feedback.status.${item.status}`)}</span>
              </span>
              {!student && <span className="mt-0.5 block whitespace-pre-line text-sm text-muted">{item.message}</span>}
              {item.answer && <span className="mt-2 block whitespace-pre-line rounded-control bg-surface-2 p-3 text-sm text-ink"><span className="block text-muted">Answer</span>{item.answer}</span>}
              <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                {!student && t(`feedback.${item.type}`)}
                {item.rating && <span className="inline-flex items-center gap-1"><Star aria-hidden size={13} className="fill-current text-warning" /> {item.rating}</span>}
                <AppDate value={item.createdAt} mode="dateTime" />
              </span>
            </span>
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

/**
 * The page around it says whom the feedback is for. `audience`:
 *   "school"  — the school's feedback to Praavyo
 *   "student" — a student's feedback to their school
 *   "parent"  — a parent's feedback to their child's school (needs studentId)
 *   "teacher" — a teacher's feedback to the school they are working in
 */
export default function FeedbackForm({ audience = "school", studentId = "", t = english }) {
  const [form, setForm] = useState(initialForm);
  const [feedback, setFeedback] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadFeedback = async () => {
    try {
      const res = await fetch("/api/feedback", { cache: "no-store" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Failed to load feedback");
      // A reported mistake has its own screen.
      setFeedback(Array.isArray(payload.feedback) ? payload.feedback.filter(({ type }) => type !== "MISTAKE") : []);
    } catch (loadError) {
      setError(loadError.message || "Failed to load feedback");
    }
  };

  useEffect(() => {
    void loadFeedback();
  }, []);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...(audience === "parent" ? { studentId } : {}),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Failed to submit feedback");

      setSuccess(payload.message || "Feedback submitted");
      setForm(initialForm);
      await loadFeedback();
    } catch (submitError) {
      setError(submitError.message || "Failed to submit feedback");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title={t("feedback.failed")} message={error} />}
      {success && (
        <AlertBanner type="success" title={t("feedback.sent")} message={t.locale === "ne" ? "" : success} />
      )}

      <form onSubmit={submit} className="card grid gap-4 p-4 sm:grid-cols-2">
        {/* A student only writes: no kind, stars or title to fill in. */}
        {audience !== "student" && <><label>
          <span className="label">{t("feedback.type")}</span>
          <select value={form.type} onChange={(event) => update("type", event.target.value)} className="input">
            {TYPES.map((value) => <option key={value} value={value}>{t(`feedback.${value}`)}</option>)}
          </select>
        </label>

        <div>
          <span className="label">{t("feedback.rating")}</span>
          <RatingStars value={form.rating} onChange={(rating) => update("rating", rating)} t={t} />
        </div>

        <label className="sm:col-span-2">
          <span className="label">{t("feedback.titleField")}</span>
          <input required value={form.title} onChange={(event) => update("title", event.target.value)} className="input" />
        </label></>}

        <label className="sm:col-span-2">
          <span className="label">{t("feedback.message")}</span>
          <textarea required rows={5} value={form.message} onChange={(event) => update("message", event.target.value)} className="input" />
        </label>

        <button type="submit" disabled={saving} className="btn btn-primary w-full sm:col-span-2 sm:w-auto sm:justify-self-end">
          <Send aria-hidden /> {audience === "student" ? (saving ? "Sending…" : "Send to my school") : t(saving ? "feedback.sending" : "feedback.send")}
        </button>
      </form>

      <SentFeedback student={audience === "student"} items={feedback} t={t} />
    </div>
  );
}
