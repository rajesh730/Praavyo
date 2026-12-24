"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect hydrates the form from persisted feedback state. */

import { useEffect, useState } from "react";
import { Send as FaPaperPlane, Star as FaStar } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { translate } from "@/lib/parents/parentI18n";
import AppDate from "@/components/common/AppDate";

const TYPES = ["GENERAL", "BUG", "SUGGESTION", "EXPERIENCE"];
// Everyone else reads English; a parent passes the language they chose.
const english = (key, params) => translate("en", key, params);

const initialForm = {
  type: "GENERAL",
  rating: "",
  title: "",
  message: "",
};

/**
 * audience:
 *   "school"  — the school's feedback to Praavyo
 *   "student" — a student's feedback to their school
 *   "parent"  — a parent's feedback to their child's school (needs studentId)
 *   "teacher" — a teacher's feedback to the school they are working in
 */
const COPY = {
  school: {
    title: "Help improve Praavyo",
  },
  student: {
    title: "Feedback to your school",
  },
  parent: {
    title: "Feedback to the school",
  },
  teacher: {
    title: "Feedback to your school",
  },
};

export default function FeedbackForm({ audience = "school", studentId = "", schoolName = "", t = english }) {
  const copy = COPY[audience] || COPY.school;
  const [form, setForm] = useState(initialForm);
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadFeedback = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/feedback", { cache: "no-store" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Failed to load feedback");
      setFeedback(Array.isArray(payload.feedback) ? payload.feedback : []);
    } catch (loadError) {
      setError(loadError.message || "Failed to load feedback");
    } finally {
      setLoading(false);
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
          rating: form.rating ? Number(form.rating) : null,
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

      <form
        onSubmit={submit}
        className="card p-3"
      >
        <div className="mb-5">
          <h2 className="font-semibold text-ink">
            {audience !== "school" && schoolName ? t("feedback.to", { school: schoolName }) : copy.title}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_180px]">
          <label className="block">
            <span className="mb-2 block text-xs font-semibold text-muted">
              {t("feedback.type")}
            </span>
            <select
              value={form.type}
              onChange={(event) => update("type", event.target.value)}
              className="input w-full"
            >
              {TYPES.map((value) => (
                <option key={value} value={value}>
                  {t(`feedback.${value}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-2 block text-xs font-semibold text-muted">
              {t("feedback.rating")}
            </span>
            <select
              value={form.rating}
              onChange={(event) => update("rating", event.target.value)}
              className="input w-full"
            >
              <option value="">{t("feedback.noRating")}</option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option key={rating} value={rating}>
                  {rating === 1 && t.locale !== "ne" ? "1 star" : t("feedback.stars", { count: rating })}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-semibold text-muted">
            {t("feedback.titleField")}
          </span>
          <input
            value={form.title}
            onChange={(event) => update("title", event.target.value)}
            placeholder={t("feedback.titleHint")}
            className="input w-full"
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-2 block text-xs font-semibold text-muted">
            {t("feedback.message")}
          </span>
          <textarea
            value={form.message}
            onChange={(event) => update("message", event.target.value)}
            placeholder={t("feedback.messageHint")}
            className="input w-full"
          />
        </label>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary inline-flex items-center justify-center gap-2 shadow-pop transition-colors"
            style={{ color: "#ffffff" }}
          >
            <FaPaperPlane style={{ color: "#ffffff" }} />
            <span style={{ color: "#ffffff" }}>
              {t(saving ? "feedback.sending" : "feedback.send")}
            </span>
          </button>
        </div>
      </form>

      <section className="card p-3">
        <h2 className="font-semibold text-ink">{t("feedback.mine")}</h2>
        {loading ? (
          <LoadingState
            title={t("common.loading")}
          />
        ) : feedback.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            {t("feedback.none")}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {feedback.map((item) => (
              <article
                key={item.id}
                className="card p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-ink">{item.title}</h3>
                  <span className="badge badge-brand text-xs">
                    {t(`feedback.status.${item.status}`)}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted">
                  {item.message}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
                  <span>{t(`feedback.${item.type}`)}</span>
                  {item.rating && (
                    <span className="inline-flex items-center gap-1">
                      <FaStar className="text-warning" />
                      {item.rating}
                    </span>
                  )}
                  <span><AppDate value={item.createdAt} mode="dateTime" /></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
