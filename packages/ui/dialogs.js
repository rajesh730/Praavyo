/**
 * Praavyo's own confirm box and message, in place of the browser's grey
 * window.confirm / alert / prompt. Drawn by components/ui/DialogHost.js.
 *
 *   if (!(await askConfirm({ title: "Delete this album?", confirmLabel: "Delete" }))) return;
 *   await showMessage({ title: "The file could not be made", message: error.message });
 *   await showMessage({ title: "Copy this link", value: url });
 */
let queue = [];
const listeners = new Set();

const change = (next) => {
  queue = next;
  listeners.forEach((listener) => listener());
};

const open = (dialog) => new Promise((resolve) => change([...queue, { ...dialog, resolve }]));

/** Resolves true when confirmed, false when cancelled or closed. */
export const askConfirm = (options) => open({ tone: "danger", ...options, kind: "confirm" });

/** Resolves when closed. `value` is shown in a box to copy. */
export const showMessage = (options) => open({ tone: "info", ...options, kind: "message" });

export const subscribeDialogs = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const currentDialog = () => queue[0] || null;

export function closeDialog(answer) {
  const [current, ...rest] = queue;
  if (!current) return;
  change(rest);
  current.resolve(answer);
}
