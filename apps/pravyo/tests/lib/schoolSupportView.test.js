jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));
import AccountManager from "@/components/admin/AccountManager";
import { SCHOOLS, ORGANIZERS } from "@/lib/admin/accounts";
import { draw, words } from "../helpers/drawnScreen";
const school = { _id: "one", schoolName: "School One", email: "one@example.com", status: "APPROVED" };
it("shows independent activity, sign-in and support signals for a school", () => {
  const support = { one: { visits: { lastActivity: "2027-01-01T00:00:00Z", recent: true }, signins: { lastSignIn: "2026-12-30T00:00:00Z", failed: 2 }, cases: { count: 3 }, feedback: { count: 1 } } };
  const text = words(draw(<AccountManager kind={SCHOOLS} rows={[school]} support={support} />));
  expect(text).toContain("Here in the last 5 minutes");
  expect(text).toContain("School signed in");
  expect(text).toContain("3 open follow-ups");
  expect(text).toContain("1 new feedback");
  expect(text).not.toContain("failed sign-ins in 7 days");
});
it("says so when a school was never here", () => {
  const text = words(draw(<AccountManager kind={SCHOOLS} rows={[school]} support={{}} />));
  expect(text).toContain("Nobody here for 30 days");
  expect(text).toContain("School never signed in");
});
it("does not add school support to the organiser list", () => {
  const text = words(draw(<AccountManager kind={ORGANIZERS} rows={[{ id: "x", name: "Organiser" }]} />));
  expect(text).not.toContain("School activity");
});
