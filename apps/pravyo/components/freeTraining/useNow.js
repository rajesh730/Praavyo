"use client";

import { useEffect, useState } from "react";

/** The time, every second. Null until the browser draws, so that the server's page and the browser's agree. */
export default function useNow() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  return now;
}
