"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Languages } from "lucide-react";
import { detectNoticeLanguage, translationTargetFor } from "@/lib/notices/noticeLanguage";

/**
 * The "Translate" button for one notice: an English notice is shown in
 * Nepali, a Nepali notice in English, and "Show original" switches back.
 * Used on every notice screen (school, teacher, student, parent).
 *
 *   <TranslatableNotice title={notice.title} body={notice.content}>
 *     {({ title, body, lang, control }) => (
 *       <>
 *         <h3 lang={lang}>{title}</h3>
 *         <p lang={lang}>{body}</p>
 *         {control}
 *       </>
 *     )}
 *   </TranslatableNotice>
 *
 * `control` is null for signed-out visitors and for text with no words.
 * Translations are kept for the page visit, so switching back and forth or
 * a live refresh of the list does not ask the server again.
 */
const LABELS = {
  ne: {
    translate: "Translate\u00a0· नेपाली",
    working: "अनुवाद हुँदैछ…",
    original: "मूल अङ्ग्रेजी हेर्नुहोस्",
    note: "AI ले अनुवाद गरेको। महत्त्वपूर्ण कुरा विद्यालयसँग पुष्टि गर्नुहोस्।",
  },
  en: {
    translate: "Translate\u00a0· English",
    working: "Translating…",
    original: "Show original Nepali",
    note: "Translated by AI. Check important details with the school.",
  },
};

const pageCache = new Map();

async function fetchTranslation(title, body) {
  try {
    const res = await fetch("/api/notices/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.data?.translation) {
      return { error: json?.message || "Could not translate this notice." };
    }
    return { translation: json.data.translation };
  } catch {
    return { error: "Could not translate. Check your connection." };
  }
}

export default function TranslatableNotice({ title = "", body = "", children }) {
  const { status } = useSession();
  const originalTitle = String(title || "");
  const originalBody = String(body || "");
  const key = `${originalTitle}\u0000${originalBody}`;
  const sourceLang = detectNoticeLanguage(originalTitle, originalBody);
  const targetLang = sourceLang ? translationTargetFor(sourceLang) : null;

  const [state, setState] = useState({ key: "", showing: false, loading: false, error: "" });
  // An edited notice (new text) starts again from its original.
  const current = state.key === key ? state : { key, showing: false, loading: false, error: "" };
  const translation = pageCache.get(key);
  const showing = current.showing && Boolean(translation);

  const onClick = async (event) => {
    // The button may sit inside a clickable row or link.
    event.preventDefault();
    event.stopPropagation();
    if (current.loading) return;
    if (showing) {
      setState({ key, showing: false, loading: false, error: "" });
      return;
    }
    if (pageCache.has(key)) {
      setState({ key, showing: true, loading: false, error: "" });
      return;
    }
    setState({ key, showing: false, loading: true, error: "" });
    const result = await fetchTranslation(originalTitle, originalBody);
    if (result.translation) pageCache.set(key, result.translation);
    setState({
      key,
      showing: Boolean(result.translation),
      loading: false,
      error: result.error || "",
    });
  };

  let control = null;
  if (status === "authenticated" && targetLang) {
    const labels = LABELS[targetLang];
    control = (
      <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <button
          type="button"
          onClick={onClick}
          disabled={current.loading}
          aria-pressed={showing}
          className="relative z-10 inline-flex min-h-[32px] items-center gap-1.5 font-semibold text-brand hover:text-brand-strong hover:underline disabled:cursor-wait disabled:opacity-70"
        >
          <Languages aria-hidden className="h-3.5 w-3.5" />
          <span>{current.loading ? labels.working : showing ? labels.original : labels.translate}</span>
        </button>
        {showing && (
          <span className="text-subtle" lang={targetLang}>
            {labels.note}
          </span>
        )}
        {current.error && (
          <span role="alert" className="text-danger">
            {current.error}
          </span>
        )}
      </span>
    );
  }

  return children({
    title: showing ? translation.title || originalTitle : originalTitle,
    body: showing ? translation.body : originalBody,
    lang: showing ? targetLang : sourceLang || undefined,
    translated: showing,
    control,
  });
}
