"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False until the page's code is running in the browser. Keep a password
 * form's submit button disabled until then: submitted earlier, the browser
 * handles the form itself and puts the password in the web address.
 */
export default function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
