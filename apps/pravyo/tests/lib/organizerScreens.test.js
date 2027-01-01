// The organisation's Home, My Profile, Settings and "Who joined".
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: jest.fn(() => ({ data: { user: { role: "ORGANIZER" } } })), signOut: jest.fn() }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  redirect: jest.fn((to) => { throw new Error(`redirect ${to}`); }),
}));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/lib/talent/organizerHome", () => ({ nextOrganizerEvent: jest.fn(), loadOrganizerProfile: jest.fn() }));

import { renderToStaticMarkup } from "react-dom/server";
import { getServerSession } from "next-auth";
import { ORGANIZER_NAV_LINKS, getTabLinks, groupNavLinks, isNavLinkActive } from "@/components/navigation/appNavigation";
import { joinedBySchool } from "@/lib/events/joinedBySchool";
import { loadOrganizerProfile, nextOrganizerEvent } from "@/lib/talent/organizerHome";
import WhoJoined from "@/components/events/WhoJoined";
import HomePage from "@/app/organizer/dashboard/page";
import ProfilePage from "@/app/organizer/profile/page";
import SettingsPage from "@/app/organizer/settings/page";

const draw = async (page) => renderToStaticMarkup(await page);
beforeEach(() => getServerSession.mockResolvedValue({ user: { id: "o1", role: "ORGANIZER" } }));

it("has a short menu with four phone tabs and one current item", () => {
  expect(groupNavLinks("ORGANIZER", ORGANIZER_NAV_LINKS).flatMap((group) => group.links.map((link) => link.name))).toEqual(["Home", "Events", "Trainings", "Research", "Talent & opportunities", "My Profile", "Settings"]);
  expect(groupNavLinks("ORGANIZER", ORGANIZER_NAV_LINKS).map((group) => group.title)).not.toContain("Other");
  expect(getTabLinks("ORGANIZER", ORGANIZER_NAV_LINKS)).toHaveLength(4);
  for (const [path, name] of [["/organizer/dashboard", "Home"], ["/organizer/profile/manage", "My Profile"], ["/organizer/events/e1/manage", "Events"]]) {
    expect(ORGANIZER_NAV_LINKS.filter((link) => isNavLinkActive(link, path, null)).map((link) => link.name)).toEqual([name]);
  }
});

it("shows the next event on Home, and nothing when there is none", async () => {
  nextOrganizerEvent.mockResolvedValue({ id: "e1", title: "City Quiz", date: "2027-01-05T00:00:00.000Z", startTime: "", endTime: "", location: "Town Hall", joined: 1 });
  const html = await draw(HomePage());
  for (const text of ["City Quiz", "1 student joined", "/organizer/events/e1/manage", "Opportunities"]) expect(html).toContain(text);
  nextOrganizerEvent.mockResolvedValue(null);
  expect(await draw(HomePage())).not.toContain("Next event");
});

it("shows the organisation as schools see it, and asks for a missing about", async () => {
  const organizer = { id: "o1", name: "Music Club", type: "Club", logoUrl: "/logo.png", about: "We teach singing", phone: "9800000000", eventCount: 2, lastEvent: "City Quiz", trainingCount: 0, lastTraining: "" };
  loadOrganizerProfile.mockResolvedValue(organizer);
  const html = await draw(ProfilePage());
  for (const text of ["Music Club", "/logo.png", "We teach singing", "9800000000", "City Quiz", "No training yet", "/organizer/profile/manage"]) expect(html).toContain(text);
  loadOrganizerProfile.mockResolvedValue({ ...organizer, about: "" });
  expect(await draw(ProfilePage())).toContain("Write what you do");
});

it("keeps only the account in Settings, and only for organisations", async () => {
  const settings = (tab) => draw(SettingsPage({ searchParams: Promise.resolve({ tab }) }));
  expect(await settings()).toMatch(/password/i);
  expect(await settings("notifications")).not.toMatch(/current password/i);
  getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER" } });
  await expect(settings()).rejects.toThrow("redirect /");
  await expect(HomePage()).rejects.toThrow("redirect /");
});

it("groups who joined by school, and never shows a student's own contact", () => {
  const school = { _id: "s1", schoolName: "Green School", principalName: "Hari", schoolPhone: "011111" };
  const entries = [
    { school: null, student: { _id: "3", name: "Sita", grade: "Grade 9", parentPhone: "9811111111" } },
    { school, student: { _id: "2", name: "Ram", grade: "Grade 8", email: "ram@example.com", phone: "9822222222" }, teamName: "Reds" },
    { school, student: { _id: "1", name: "Aarav", grade: "Grade 7" }, teamName: "Reds" },
    { school: { _id: "s2", name: "Alpha School" }, contactPerson: "Gita", contactPhone: "022222", student: { _id: "4", name: "Nima" } },
    { school, student: null },
  ];
  const groups = joinedBySchool(entries);
  expect(groups.map((group) => [group.name, group.contactName, group.phone, group.students.map((student) => student.name)])).toEqual([
    ["Alpha School", "Gita", "022222", ["Nima"]],
    ["Green School", "Hari", "011111", ["Aarav", "Ram"]],
    ["Students without a school", "", "", ["Sita"]],
  ]);
  const html = renderToStaticMarkup(<WhoJoined eventId="e1" entries={entries} />);
  expect(html).toContain("9811111111");
  expect(html).not.toMatch(/ram@example\.com|9822222222/);
  expect(renderToStaticMarkup(<WhoJoined eventId="e1" entries={[]} />)).toContain("Nobody has joined yet");
});
