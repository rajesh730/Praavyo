/** Talent & opportunities for an organisation: find students, see who said yes, and offer something. */
const mockRedirect = jest.fn((address) => { throw new Error(`to ${address}`); });
jest.mock("next/navigation", () => ({ redirect: (address) => mockRedirect(address), useRouter: () => ({ replace: jest.fn(), push: jest.fn() }), usePathname: () => "/organizer/talent-discovery", useSearchParams: () => new URLSearchParams() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "ORGANIZER", calendarPreference: "AD" } } }) }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));

import useIsPhone from "@pravyo/ui/useIsPhone";
import TalentPage from "@/app/organizer/talent-discovery/page";
import FindTalent, { TalentResults } from "@/components/organizer/FindTalent";
import { OpportunityCard } from "@/components/organizer/Opportunities";
import { InvitationList } from "@/components/organizer/TalentInvitations";
import { HREF_INDICATOR_KEYS, ORGANIZER_NAV_LINKS } from "@/components/navigation/appNavigation";
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

const nothing = () => {};
afterEach(() => useIsPhone.mockReturnValue(false));

describe("the three places", () => {
  it("are one row of tabs, each with its own news", () => {
    const { tabs } = ORGANIZER_NAV_LINKS.find(({ href }) => href === "/organizer/talent-discovery");
    expect(tabs).toEqual([["Find talent", "/organizer/talent-discovery"], ["Invitations", "/organizer/talent-discovery?tab=invitations"], ["Opportunities", "/organizer/talent-discovery?tab=opportunities"]]);
    expect(HREF_INDICATOR_KEYS["/organizer/talent-discovery?tab=invitations"]).toBe("organizer.acceptedStudents");
    expect(HREF_INDICATOR_KEYS["/organizer/talent-discovery?tab=opportunities"]).toBe("organizer.opportunitiesReturned");
  });

  it("keep the old address of the opportunities working", async () => {
    await expect(TalentPage({ searchParams: Promise.resolve({ view: "opportunities" }) })).rejects.toThrow("to /organizer/talent-discovery?tab=opportunities");
  });
});

describe("finding talent", () => {
  it("asks for the talent first; on a phone the place and grade wait behind Filters", () => {
    useIsPhone.mockReturnValue(true);
    const phone = draw(<FindTalent />);
    expect(words(phone)).toContain("Talent category");
    expect(words(phone)).not.toContain("Province");
    expect(buttonOf(phone, "Filters")).toBeDefined();
    useIsPhone.mockReturnValue(false);
    const computer = draw(<FindTalent />);
    expect(words(computer)).toContain("Province");
    expect(buttonOf(computer, "Filters")).toBeUndefined();
  });

  it("does not repeat the bottom bar", () => {
    expect(words(draw(<FindTalent />))).not.toMatch(/Organise an event|Offer a training/);
  });

  const hidden = { id: "m1", gradeBand: "Grade 8", school: { name: "Himal Academy", district: "Kathmandu", province: "Bagmati" }, talents: ["Singing"], talentAreas: [{ category: "MUSIC", item: "Singing" }] };
  const open = { id: "s9", name: "Sita Rai", grade: "Grade 9", talents: ["Dance"] };
  const results = (found) => draw(<TalentResults found={{ total: 0, matches: [], openStudents: [], ...found }} onInvite={nothing} />);

  it("says why a name is hidden only when one is", () => {
    const html = results({ total: 1, matches: [hidden] });
    expect(words(html)).toContain("1 student Names stay hidden until the school and the student agree.");
    expect(words(html)).toContain("Student, Grade 8 Himal Academy, Kathmandu");
    expect(buttonOf(html, "Invite for Singing")).toBeDefined();
    expect(words(results({ total: 1, openStudents: [open] }))).not.toContain("hidden");
  });

  it("says so when nobody is found", () => {
    expect(words(results())).toBe("No student found Try fewer filters.");
  });
});

describe("invitations", () => {
  const invite = (patch) => ({ id: "i1", item: "Singing", opportunityTitle: "Singing audition", status: "PENDING_SCHOOL", reviewReason: "", school: { name: "Himal Academy", district: "Kathmandu" }, student: null, ...patch });
  const accepted = invite({ id: "i2", opportunityTitle: "Stage show", status: "ACCEPTED", school: { name: "Himal Academy", contactName: "Hari Rai", phone: "014000000" }, student: { name: "Sita Rai", grade: "Grade 8", portfolioUrl: "" } });

  it("start with who said yes, and whom to call", () => {
    const html = draw(<InvitationList requests={[invite(), accepted]} />);
    expect(words(html)).toMatch(/^Stage show Said yes Singing · Himal Academy Sita Rai, Grade 8/);
    expect(words(html)).toContain("Next, call Hari Rai, Himal Academy");
    expect(linkTo(html, "014000000")).toBe("tel:014000000");
    expect(words(html)).toContain("Singing audition Waiting for the school");
  });

  it("say what Praavyo answered", () => {
    expect(words(draw(<InvitationList requests={[invite({ status: "REJECTED", reviewReason: "Please say when." })]} />))).toContain("Praavyo says: Please say when.");
  });

  it("lead to the search when there are none", () => {
    expect(linkTo(draw(<InvitationList requests={[]} />), "Find talent")).toBe("/organizer/talent-discovery");
  });
});

describe("an opportunity", () => {
  const row = (patch) => ({ id: "o1", title: "Singers for a showcase", talent: "Singing", status: "PUBLISHED", registrationStatus: "OPEN", description: "Sing on stage.", targeting: { reachType: "NATIONWIDE" }, registrationDeadline: null, eventDate: null, eligibleGrades: [], registrationCounts: {}, reviewReason: "", ...patch });
  const card = (patch) => draw(<OpportunityCard row={row(patch)} onEdit={nothing} onClose={nothing} onReopen={nothing} />);

  it("has its name first, and no zeros", () => {
    expect(words(card())).toMatch(/^Singers for a showcase Open for schools Singing · /);
    expect(words(card())).not.toMatch(/\b0\b|confirmed/);
    expect(words(card({ registrationCounts: { ACCEPTED: 3, PENDING_STUDENT: 1 } }))).toContain("3 students confirmed · 1 waiting");
    expect(words(card({ registrationCounts: { ACCEPTED: 1 } }))).toContain("1 student confirmed");
  });

  it("offers the one thing that can be done now", () => {
    expect(actions(card())).toEqual(["Close"]);
    expect(actions(card({ status: "CLOSED", registrationStatus: "CLOSED" }))).toEqual(["Open again"]);
    expect(actions(card({ registrationStatus: "EXPIRED" }))).toEqual([]);
    expect(actions(card({ status: "PENDING" }))).toEqual(["Edit"]);
    const sentBack = card({ status: "REJECTED", reviewReason: "Add the date." });
    expect(actions(sentBack)).toEqual(["Correct and send again"]);
    expect(words(sentBack)).toContain("Sent back");
    expect(words(sentBack)).toContain("Praavyo asks: Add the date.");
  });
});
