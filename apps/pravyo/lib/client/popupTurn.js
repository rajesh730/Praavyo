/**
 * One pop-up of our own for each time Praavyo is opened, so that the free
 * training and the app never ask right after each other. The question about
 * notifications is not counted. Forgotten when the page loads again.
 */
let taken = false;
export function takePopupTurn() {
  if (taken || document.querySelector(".modal-overlay")) return false;
  taken = true;
  return true;
}
