import { dreamItFits, eventHost, groupByHost } from "@/lib/events/eventHost";
import { eventPlace } from "@/components/events/StudentEventsManager";
import { Standing } from "@/components/events/StudentEventStanding";
import { buttonOf, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/", useSearchParams: () => ({ get: () => null }) }));
jest.mock("@/lib/client/useRealtimeChannel", () => () => {});

const soon = new Date(Date.now() + 9 * 86400000).toISOString();
const open = { _id: "e1", title: "Poster contest", status: "APPROVED", lifecycleStatus: "ACTIVE", eventWorkflowStatus: "OPEN_FOR_REGISTRATION", date: soon, eventStatus: "OPEN", isGradeEligible: true };

describe("who organises an event", () => {
  it("is the school, Praavyo or an organisation", () => {
    expect(eventHost({ eventScope: "SCHOOL" }, { school: { name: "Green School" } })).toMatchObject({ kind: "SCHOOL", name: "Green School" });
    expect(eventHost({ eventScope: "PLATFORM" })).toMatchObject({ kind: "PRAAVYO", name: "Praavyo" });
    expect(eventHost({ eventScope: "PLATFORM", ownerType: "ORGANIZER" }, { brand: { id: "o", name: "Art Club" } })).toMatchObject({ kind: "ORGANISATION", name: "Art Club" });
  });

  it("gets a heading only when there is more than one kind", () => {
    const school = { host: { kind: "SCHOOL" } };
    expect(groupByHost([school]).map(({ title }) => title)).toEqual([""]);
    expect(groupByHost([{ host: { kind: "ORGANISATION" } }, school]).map(({ title }) => title)).toEqual(["From my school", "From organisations"]);
  });
});

it("finds the event that goes with the student's own direction, by whole words", () => {
  expect(dreamItFits(open, ["Animals", "Drawing"])).toBe("Drawing");
  expect(dreamItFits({ title: "Party for parents" }, ["Drawing"])).toBe("");
  expect(dreamItFits(open, ["A pilot"])).toBe("");
});

it("puts every event in one place", () => {
  expect(eventPlace(open)).toBe("OPEN");
  expect(eventPlace({ ...open, participationStatus: "ENROLLED", resultsPublished: true })).toBe("MINE");
  expect(eventPlace({ ...open, resultsPublished: true })).toBe("FINISHED");
});

describe("joining, on the event's page", () => {
  const show = (patch) => draw(<Standing event={{ ...open, ...patch }} onJoin={() => {}} onLeave={() => {}} />);
  it("has a button only when the student can use it", () => {
    expect(buttonOf(show({ canRequest: true }), "Join this event")).toBeTruthy();
    expect(words(show({}))).toMatch(/Your school chooses who takes part\. Ask your class teacher/);
    expect(show({ canRequest: true, eventStatus: "FULL" })).toBe("");
    expect(buttonOf(show({ participationStatus: "ENROLLED", canWithdraw: true }), "I cannot come")).toBeTruthy();
    expect(show({ canRequest: true, resultsPublished: true })).toBe("");
  });
});
