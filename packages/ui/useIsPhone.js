"use client";

import { useSyncExternalStore } from "react";

const PHONE = "(max-width: 639px)";

function subscribe(onChange) {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * True on a phone-sized screen. For the few screens whose phone layout is a
 * different set of controls (a card per row instead of a wide table), where
 * drawing both and hiding one would duplicate every input. Everything else
 * should use responsive classes.
 */
export default function useIsPhone() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);
}
