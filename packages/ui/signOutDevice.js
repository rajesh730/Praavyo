"use client";

import { signOut } from "next-auth/react";
import { askAboutAlertsAgain, forgetThisDevice } from "./devicePush.js";

/** Tab storage of a half-typed student registration (children's details). */
export const STUDENT_DRAFT_PREFIX = "praavyo:add-student:";

function forgetDrafts() {
  try {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(STUDENT_DRAFT_PREFIX))
      .forEach((key) => sessionStorage.removeItem(key));
  } catch { /* storage blocked: nothing was kept */ }
}

/**
 * Sign out and stop this device ringing for the account. Every logout button
 * uses this, so a shared phone or laptop never keeps receiving the previous
 * person's notifications. A failure to forget the device never blocks logout.
 */
export async function signOutAndForgetDevice(options = { callbackUrl: "/login" }) {
  forgetDrafts();
  askAboutAlertsAgain();
  await Promise.race([
    forgetThisDevice().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  return signOut(options);
}
