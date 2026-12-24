/** The organisation opened the screen that shows this news: it is not new any more. */
export function organizerSaw(about, entityId = "") {
  return fetch("/api/organizer/notifications/read", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ about, entityId }),
  }).catch(() => {});
}
