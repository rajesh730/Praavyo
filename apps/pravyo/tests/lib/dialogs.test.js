import { askConfirm, closeDialog, currentDialog, showMessage } from "@pravyo/ui/dialogs";

it("shows one box at a time and answers each caller", async () => {
  const first = askConfirm({ title: "Delete?" });
  const second = showMessage({ title: "Done" });
  expect(currentDialog()).toMatchObject({ kind: "confirm", title: "Delete?" });
  closeDialog(true);
  expect(currentDialog()).toMatchObject({ kind: "message", title: "Done" });
  closeDialog(false);
  expect(await Promise.all([first, second])).toEqual([true, false]);
  expect(currentDialog()).toBeNull();
});
