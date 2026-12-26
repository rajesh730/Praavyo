"use client";

import { useCallback, useEffect, useState } from "react";
import { sendJson } from "@/lib/client/sendJson";

const ADDRESS = "/api/admin/google-search/pages";
const DAY = 24 * 60 * 60 * 1000;
/** Google answers about one page at a time and has a limit for a day: the rest is checked on the next visit. */
const MOST = 150;
const AT_ONCE = 5;

const isOld = (at) => !at || Date.now() - new Date(at) > DAY;
/** Pages whose check is older than a day, the oldest first. */
export const staleUrls = ({ state, pages }) => pages
  .filter(({ auditAt, googleAt }) => isOld(auditAt) || (state === "ready" && isOld(googleAt)))
  .sort((a, b) => String(a.auditAt || "").localeCompare(String(b.auditAt || "")))
  .map(({ url }) => url);

/**
 * Every public page with its last check, and a new check of the old ones.
 * `answer`: { state, site, canMeasure, pages }; `left`: pages still being
 * checked; `again()`: checks every page now; `put(page)`: one page changed.
 */
export default function useSearchPages() {
  const [answer, setAnswer] = useState(null);
  const [left, setLeft] = useState(0);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const put = useCallback((page) => setAnswer((now) => ({ ...now, pages: now.pages.map((old) => (old.url === page.url ? { ...old, ...page } : old)) })), []);

  useEffect(() => {
    let live = true;
    (async () => {
      const first = await sendJson("GET", ADDRESS);
      if (!live) return;
      setAnswer(first);
      const queue = (round ? first.pages.map(({ url }) => url) : staleUrls(first)).slice(0, MOST);
      if (!queue.length) return;
      setLeft(queue.length);
      let failure = null;
      await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        while (live && queue.length && !failure) {
          const page = await sendJson("POST", ADDRESS, { url: queue.shift() }).catch((reason) => { failure = reason; });
          if (live && page) { put(page); setLeft((now) => now - 1); }
        }
      }));
      if (failure) throw failure;
      // Which pages no other page links to is only known when all are read.
      const last = await sendJson("GET", ADDRESS);
      if (live) { setAnswer(last); setLeft(0); }
    })().catch((reason) => { if (live) { setError(reason.message); setLeft(0); } });
    return () => { live = false; };
  }, [round, put]);

  const again = useCallback(() => { setError(""); setRound((now) => now + 1); }, []);
  return { answer, left, error, again, put };
}
