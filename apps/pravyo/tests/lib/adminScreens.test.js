/** Super Admin's screens, drawn as they open. */
let mockTab = "approvals";
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), useSearchParams: () => new URLSearchParams(`tab=${mockTab}`), usePathname: () => "/admin/dashboard" }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

import AdminDashboard from "@/app/admin/dashboard/page";
import TalentOrganizersPage from "@/app/admin/talent-organizers/page";
import { actions, draw, words } from "../helpers/drawnScreen";

const open = (tab) => { mockTab = tab; return draw(<AdminDashboard />); };
const titles = (html) => [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)].map(([, inner]) => words(inner));

it("says the name of a screen once", () => {
  expect(titles(open("approvals"))).toEqual(["Approvals"]);
  expect(titles(open("schools"))).toEqual(["Schools"]);
  expect(titles(open("notices"))).toEqual(["Notices"]);
  expect(titles(open("events"))).toEqual(["Praavyo events"]);
  expect(titles(open("spotlight"))).toEqual(["School Spotlight"]);
  expect(titles(open("stars"))).toEqual(["Star Students"]);
});

it("opens on Approvals when an old link names a tab that is gone", () => {
  expect(titles(open("something-old"))).toEqual(["Approvals"]);
  // The old addresses of judging and results are in Events now.
  expect(titles(open("judging"))).toEqual(["Praavyo events"]);
});

it("gives organisers the address of the form to join, and never leads out of the dashboard", () => {
  const html = draw(<TalentOrganizersPage />);
  expect(titles(html)).toEqual(["Talent Organisers"]);
  expect(actions(html)).toContain("Copy registration link");
  expect(html).not.toContain('href="/organizer/apply"');
});
