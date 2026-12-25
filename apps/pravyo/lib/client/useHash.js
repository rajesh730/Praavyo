"use client";

import { useSyncExternalStore } from "react";

const subscribe = (tell) => {
  window.addEventListener("hashchange", tell);
  return () => window.removeEventListener("hashchange", tell);
};

/** What stands after the # of the address: "admission" for /schools/1#admission. "" while the server draws the page. */
export default function useHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
}
