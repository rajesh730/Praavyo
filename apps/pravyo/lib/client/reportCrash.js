/** Tell Praavyo that a screen crashed. The browser sends it even when the page closes. */
export function reportCrash(error) {
  try {
    const body = JSON.stringify({ path: window.location.pathname, message: `${error?.name || "Error"}: ${error?.message || ""}`, detail: String(error?.stack || "").slice(0, 2000), digest: error?.digest });
    void fetch("/api/faults", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch {
    // The crash screen itself must always show.
  }
}
