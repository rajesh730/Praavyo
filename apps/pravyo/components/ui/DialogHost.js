"use client";

import { useSyncExternalStore } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { closeDialog, currentDialog, subscribeDialogs } from "@pravyo/ui/dialogs";

/** Draws the box opened by askConfirm() or showMessage() (@pravyo/ui/dialogs). */
export default function DialogHost() {
  const dialog = useSyncExternalStore(subscribeDialogs, currentDialog, () => null);
  if (!dialog) return null;
  const message = dialog.kind === "message";
  return (
    <ConfirmDialog
      open
      title={dialog.title}
      message={dialog.message}
      tone={dialog.tone}
      confirmLabel={dialog.confirmLabel || (message ? "OK" : "Confirm")}
      cancelLabel={message ? null : dialog.cancelLabel}
      onConfirm={() => closeDialog(true)}
      onClose={() => closeDialog(false)}
    >
      {dialog.value && (
        <input readOnly aria-label={dialog.title} className="input mt-3 w-full" value={dialog.value} onFocus={(event) => event.target.select()} />
      )}
    </ConfirmDialog>
  );
}
