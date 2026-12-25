// "Turn off" in Settings, remembered on this browser: its own permission stays
// granted and would otherwise switch alerts back on at the next screen.
const offKey = (role) => `praavyo:device-push-off:${role}`;

export function isTurnedOff(role) {
  try {
    return window.localStorage.getItem(offKey(role)) === "1";
  } catch {
    return false;
  }
}

export function rememberTurnedOff(role, off) {
  try {
    if (off) window.localStorage.setItem(offKey(role), "1");
    else window.localStorage.removeItem(offKey(role));
  } catch {
    // Private mode: applies to this page view only.
  }
}
