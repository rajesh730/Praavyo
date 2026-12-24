"use client";

import { useState } from "react";
import { rememberValue } from "./rememberedState.js";

/**
 * Opens a screen on the choices in its link (an alert, for example): they
 * replace what the screen remembered. `choices` are remembered-state keys and
 * values. Give it a `key` that changes with the link, so a second link to the
 * screen already open is followed too.
 */
export default function OpenAt({ choices, children }) {
  useState(() => {
    // Never on the server: what is remembered there would be everybody's.
    if (typeof window === "undefined") return;
    Object.entries(choices).forEach(([key, value]) => rememberValue(key, value));
  });
  return children;
}
