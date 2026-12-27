"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** What lies over the page now, the topmost last. The phone's Back button closes that one. */
const layers = [];
const closeTop = () => layers.pop()?.();

/**
 * Something that opens over the whole screen: [what is shown, show, hide].
 * Back closes it and leaves the page where it was, as in any phone app.
 */
export default function useLayer() {
  const [shown, setShown] = useState(null);
  const mine = useRef(null);

  const show = useCallback((what) => {
    if (mine.current) return;
    if (layers.length === 0) window.addEventListener("popstate", closeTop);
    window.history.pushState(null, "");
    mine.current = () => {
      mine.current = null;
      if (layers.length === 0) window.removeEventListener("popstate", closeTop);
      setShown(null);
    };
    layers.push(mine.current);
    setShown(what);
  }, []);
  // Asked twice, it still goes back only once.
  const leaving = useRef(null);
  const hide = useCallback(() => {
    if (!mine.current || leaving.current === mine.current) return;
    leaving.current = mine.current;
    window.history.back();
  }, []);

  useEffect(() => () => {
    const at = layers.indexOf(mine.current);
    if (at < 0) return;
    layers.splice(at, 1);
    if (layers.length === 0) window.removeEventListener("popstate", closeTop);
  }, []);
  return [shown, show, hide];
}
