// The school's performance programs, one row each, with the step that is due.
import ProgramList, { ProgramStepper } from "@/components/programs/ProgramList";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: () => ({ calendar: "BS" }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

beforeAll(() => jest.useFakeTimers({ now: new Date("2026-12-24T00:00:00Z") }));
afterAll(() => jest.useRealTimers());

const nothing = () => {};
const program = (patch) => ({
  _id: "p1", title: "Dashain Program", date: "2026-12-30T05:15:00Z", venue: "School hall", stage: "OPEN",
  performances: [{}, {}, {}], performerCount: 24, performedCount: 0, assignedTeachers: [{ name: "Sita Sharma" }], ...patch,
});
const list = (item, isSchool = true) => draw(<ProgramList programs={[item]} isSchool={isSchool} onOpen={nothing} onPublish={nothing} onView={nothing} />);

it("has one row per program, and no button that cannot be used", () => {
  const html = list(program());
  expect(words(html)).toContain("Dashain Program Taking names");
  expect(words(html)).toContain("3 performances · 24 students");
  expect(words(html)).toContain("In charge: Sita Sharma");
  expect(actions(html)).toHaveLength(1);
  expect(html).not.toMatch(/disabled=""|<table/);
});

it("leaves out what is still empty", () => {
  const text = words(list(program({ performances: [], performerCount: 0, assignedTeachers: [], venue: "" })));
  expect(text).not.toMatch(/\b0\b|In charge|undefined|—/);
});

it("says what to do next when a program waits for it", () => {
  expect(words(list(program({ date: "2026-12-20T05:15:00Z" })))).toContain("Next: lock each list, then mark success");
  expect(words(list(program({ stage: "LOCKED" })))).toContain("Next: mark success");
  expect(words(list(program()))).not.toContain("Next:");
});

it("lets only the school publish, once there is a result", () => {
  const ready = program({ stage: "LOCKED", performedCount: 20 });
  expect(actions(list(ready))).toContain("Publish result");
  expect(words(list(ready))).toContain("24 students · 20 success");
  expect(actions(list(ready, false))).toHaveLength(1);
});

it("keeps Unpublish behind the options of a published program", () => {
  const out = program({ stage: "PUBLISHED", performedCount: 20 });
  expect(actions(list(out)).slice(1)).toEqual(["View certificates", ""]);
  expect(words(list(out))).not.toContain("Unpublish");
  expect(actions(list(out, false)).slice(1)).toEqual(["View certificates"]);
});

it("names every step in full, also on a phone", () => {
  const html = draw(<ProgramStepper stage="LOCKED" />);
  expect(words(html)).toBe("Add students Mark success Certificates");
  expect(html).not.toMatch(/truncate|hidden/);
  expect(html).toMatch(/is-done[^>]*>Add students/);
  expect(html).toMatch(/is-now[^>]*>Mark success/);
});
