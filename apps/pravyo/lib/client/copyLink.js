import { showMessage } from "@pravyo/ui/dialogs";

/** Copies a page's full address. Where that is not allowed, the address is shown to copy by hand. */
export async function copyLink(path) {
  const address = new URL(path, window.location.origin).toString();
  try {
    await navigator.clipboard.writeText(address);
    return true;
  } catch {
    showMessage({ title: "Copy this link", value: address });
    return false;
  }
}
