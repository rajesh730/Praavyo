"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share } from "lucide-react";
import Modal from "@/components/shared/Modal";
import { takePopupTurn } from "@/lib/client/popupTurn";
import { useInstallApp } from "@pravyo/ui/installApp";

const KEY = "praavyo:app-asked";
const DONE = "done";

const WORDS = {
  en: {
    title: "Get the Praavyo app",
    text: "Open Praavyo with one tap from your home screen. It is free.",
    install: "Install app", later: "Not now", done: "I have added it",
    share: "Tap Share", add: "Tap “Add to Home Screen”, then “Add”", open: "Open Praavyo from there and sign in",
  },
  ne: {
    title: "Praavyo एप राख्नुहोस्",
    text: "फोनको स्क्रिनबाट एक थिचाइमै Praavyo खुल्छ। यो निःशुल्क छ।",
    install: "एप राख्नुहोस्", later: "अहिले होइन", done: "मैले राखिसकेँ",
    share: "Share थिच्नुहोस्", add: "“Add to Home Screen” अनि “Add” थिच्नुहोस्", open: "त्यहाँबाट Praavyo खोलेर साइन इन गर्नुहोस्",
  },
};

/** Once a Nepal day, and never again after "I have added it". */
export const asksToday = (kept, today) => kept !== DONE && kept !== today;
const today = () => new Date(Date.now() + 20700000).toISOString().slice(0, 10);
const read = () => { try { return window.localStorage.getItem(KEY); } catch { return null; } };
const keep = (value) => { try { window.localStorage.setItem(KEY, value); } catch { /* Private mode: it asks again next time. */ } };

/** What the pop-up says. `mode`: "prompt" has a button that installs; an iPhone has no such thing, so it shows the steps. */
export function InstallBox({ mode, language = "en", onInstall, onLater, onDone }) {
  const words = WORDS[language] || WORDS.en;
  return (
    <Modal
      size="sm"
      onClose={onLater}
      title={words.title}
      footer={
        <>
          <button type="button" onClick={onLater} className="btn btn-ghost">{words.later}</button>
          {mode === "prompt"
            ? <button type="button" onClick={onInstall} className="btn btn-primary"><Download aria-hidden /> {words.install}</button>
            : <button type="button" onClick={onDone} className="btn btn-secondary">{words.done}</button>}
        </>
      }
    >
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- the app's own small icon */}
        <img src="/app-icon-192.png" alt="" width={64} height={64} className="shrink-0 rounded-card" />
        <p className="text-ink">{words.text}</p>
      </div>
      {mode === "ios" && (
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-ink">
          <li>{words.share} <Share aria-hidden size={18} className="inline align-text-bottom" /></li>
          <li>{words.add}</li>
          <li>{words.open}</li>
        </ol>
      )}
    </Modal>
  );
}

/**
 * Offers the app on the first screen of whoever does not have it (owner,
 * 2026-12-28). The browser offers to install only where the app is missing;
 * an iPhone cannot tell, so there one can say it is done.
 */
export default function InstallPopup({ language = "en" }) {
  const { mode, install } = useInstallApp();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!mode || !asksToday(read(), today())) return undefined;
    const timer = window.setInterval(() => {
      if (!takePopupTurn()) return;
      window.clearInterval(timer);
      keep(today());
      setIsOpen(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [mode]);

  if (!isOpen || !mode) return null;
  const close = () => setIsOpen(false);
  return createPortal(
    <InstallBox
      mode={mode}
      language={language}
      onLater={close}
      onInstall={() => { close(); install(); }}
      onDone={() => { keep(DONE); close(); }}
    />,
    document.body
  );
}
