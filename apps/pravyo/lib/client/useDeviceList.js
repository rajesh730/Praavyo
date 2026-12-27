"use client";

import { useCallback, useSyncExternalStore } from "react";

const MOST = 300;
const CHANGED = "device-list";
const read = (name) => { try { return window.localStorage.getItem(name) || ""; } catch { return ""; } };
const subscribe = (tell) => {
  window.addEventListener(CHANGED, tell);
  window.addEventListener("storage", tell);
  return () => { window.removeEventListener(CHANGED, tell); window.removeEventListener("storage", tell); };
};

/** Ids remembered on this device only: [has(id), add(id)]. Used for what was seen, never for anything that counts. */
export default function useDeviceList(name) {
  const saved = useSyncExternalStore(subscribe, () => read(name), () => "");
  const has = (id) => saved.split(" ").includes(id);
  const add = useCallback((id) => {
    const ids = read(name).split(" ").filter(Boolean);
    if (ids.includes(id)) return;
    try { window.localStorage.setItem(name, [...ids, id].slice(-MOST).join(" ")); } catch { return; }
    window.dispatchEvent(new Event(CHANGED));
  }, [name]);
  return [has, add];
}
