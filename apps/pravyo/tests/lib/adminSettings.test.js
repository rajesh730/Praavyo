// Super Admin → Settings → Admin Accounts.
import AdminAccounts, { AccessDialog, AddAdminDialog, AdminList } from "@/components/settings/AdminAccounts";
import useAnswer from "@/lib/client/useAnswer";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

jest.mock("@/lib/client/useAnswer", () => jest.fn());
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));

const nothing = () => {};
const admin = (patch) => ({ id: "a2", name: "Asha Rai", email: "asha@praavyo.example", status: "APPROVED", createdAt: "2026-03-01T00:00:00.000Z", ...patch });
const list = (admins) => draw(<AdminList admins={admins} me="a1" onAsk={nothing} />);

it("shows each admin with what can be done, without raw words", () => {
  const html = list([admin({ id: "a1", name: "Rupa Karki" }), admin(), admin({ id: "a3", name: "", status: "UNSUBSCRIBED" })]);
  expect(words(html)).toMatch(/^Rupa Karki You asha@praavyo\.example Added Mar 1, 2026/);
  expect(words(html)).toContain("asha@praavyo.example Not active");
  expect(words(html)).not.toMatch(/APPROVED|UNSUBSCRIBED|Bootstrap|Managed/);
  // Nobody closes their own door, so there is no dead button either.
  expect(actions(html)).toEqual(["Deactivate", "Reactivate"]);
});

it("is a list a phone can show, not a wide table", () => {
  expect(list([admin()])).not.toMatch(/overflow-x-auto|min-w-\[/);
});

it("asks for your password in the box that needs it", () => {
  const closing = draw(<AccessDialog admin={admin()} onClose={nothing} onDone={nothing} />);
  expect(words(closing)).toContain("Deactivate Asha Rai? They cannot sign in until you reactivate them. Your password");
  expect(buttonOf(closing, "Deactivate").disabled).toBe(true);
  expect(words(draw(<AccessDialog admin={admin({ status: "UNSUBSCRIBED" })} onClose={nothing} onDone={nothing} />))).toContain("Reactivate Asha Rai?");
});

it("adds an admin with four fields", () => {
  const html = draw(<AddAdminDialog onClose={nothing} onDone={nothing} />);
  expect([...html.matchAll(/<span class="label">(.*?)<\/span>/g)].map(([, name]) => name)).toEqual(["Name", "Email", "Starting password", "Your password"]);
  expect(words(html)).toContain("At least 8 characters, with a letter and a number");
});

it("asks for a second admin only while there is one", () => {
  const screen = (admins) => { useAnswer.mockReturnValue({ answer: { data: { admins, currentAdminId: "a1" } }, again: nothing }); return words(draw(<AdminAccounts />)); };
  expect(screen([admin({ id: "a1" }), admin({ status: "UNSUBSCRIBED" })])).toContain("Add a second admin");
  expect(screen([admin({ id: "a1" }), admin()])).not.toContain("Add a second admin");
});
