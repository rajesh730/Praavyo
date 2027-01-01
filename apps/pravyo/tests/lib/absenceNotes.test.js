import { addDays, cleanAbsence, noteSteps } from "@/lib/attendance/absenceWords";
import { countDays, monthOf } from "@/lib/attendance/months";
import { decidesAlone, planVisibility } from "@/lib/students/profileVisibility";

jest.mock("@/lib/notifications/tellParents", () => ({ parentsWho: jest.fn(), tellParents: jest.fn() }));
jest.mock("@/lib/portfolio/portfolioVerification", () => ({ tellStudent: jest.fn() }));

const TODAY = "2027-01-01";

describe("an absence note", () => {
  it("is for one day unless a last day is given", () => {
    expect(cleanAbsence({ from: "2027-01-03", reason: "FAMILY", note: " Wedding " }, TODAY)).toEqual({ value: { from: "2027-01-03", to: "2027-01-03", reason: "FAMILY", note: "Wedding" } });
    expect(addDays("2026-12-31", 1)).toBe(TODAY);
  });

  it.each([
    [{ from: "2027-02-30", reason: "SICK" }],
    [{ from: "2027-01-05", to: "2027-01-04", reason: "SICK" }],
    [{ from: "2026-12-20", reason: "SICK" }],
    [{ from: "2027-05-01", reason: "SICK" }],
    [{ from: "2027-01-02", to: "2027-02-10", reason: "SICK" }],
    [{ from: TODAY, reason: "toString" }],
    [{ from: TODAY, reason: "OTHER" }],
    [null],
  ])("is refused: %j", (body) => expect(cleanAbsence(body, TODAY).error).toBeTruthy());

  it("always says whose turn it is", () => {
    const states = (note) => noteSteps({ sentBy: "STUDENT", ...note }).map(({ state }) => state);
    expect(states({ status: "PARENT" })).toEqual(["done", "now", "next"]);
    expect(states({ status: "TEACHER" })).toEqual(["done", "done", "now"]);
    expect(states({ status: "TEACHER", noParent: true })).toEqual(["done", "now"]);
    expect(states({ status: "TEACHER", sentBy: "PARENT" })).toEqual(["done", "now"]);
    expect(states({ status: "PARENT_NO" })).toEqual(["done", "no", "next"]);
  });
});

describe("accepted leave", () => {
  it("shows at once, never on a Saturday, over a mark or from a note still waiting", () => {
    const { withLeave } = require("@/lib/attendance/absenceWords");
    const notes = [{ status: "ACCEPTED", from: "2027-01-01", to: "2027-01-04" }, { status: "PARENT", from: "2027-01-06", to: "2027-01-06" }];
    expect(withLeave({ "2027-01-04": "PRESENT" }, notes, "2027-01-01", "2027-01-30")).toEqual({ "2027-01-01": "LEAVE", "2027-01-03": "LEAVE", "2027-01-04": "PRESENT" });
  });
});

describe("the month on the screen", () => {
  it("is the reader's own month, without a gap to the one before", () => {
    for (const calendar of ["AD", "BS"]) {
      const now = monthOf(TODAY, calendar);
      expect(now.days).toContain(TODAY);
      for (let back = 1; back < 12; back += 1) expect(addDays(monthOf(TODAY, calendar, back).to, 1)).toBe(monthOf(TODAY, calendar, back - 1).from);
    }
    expect(monthOf(TODAY, "AD")).toMatchObject({ title: "January 2027", from: TODAY, to: "2027-01-31", weekday: 5 });
    expect(monthOf(TODAY, "BS").title).toBe("Poush 2083");
  });

  it("counts only its own days", () => {
    expect(countDays(monthOf(TODAY, "AD"), { [TODAY]: "LEAVE", "2027-01-04": "PRESENT", "2026-12-31": "ABSENT" })).toEqual({ PRESENT: 1, LEAVE: 1, ABSENT: 0 });
  });
});

describe("who can see a profile", () => {
  const now = new Date("2027-01-01T06:00:00Z");
  const child = { status: "ACTIVE", grade: "Grade 8", dateOfBirth: "2013-01-05", publicProfile: { visibility: "PRIVATE" } };
  const see = (student, wanted) => planVisibility(student, wanted, now);

  it("opens the internet only with a parent's yes", () => {
    expect(see(child, "PUBLIC")).toMatchObject({ ask: true, set: { "publicProfile.visibility": "PRAAVYO", "publicProfile.internet": { status: "ASKED" } } });
    expect(see({ ...child, publicProfile: { visibility: "PRAAVYO", internet: { status: "YES" } } }, "PUBLIC")).not.toHaveProperty("ask");
    expect(see({ ...child, publicProfile: { visibility: "PRAAVYO", internet: { status: "NO" } } }, "PUBLIC").ask).toBe(true);
  });

  it("leaves a page that is public already as it is, and closes at once", () => {
    expect(see({ ...child, publicProfile: { visibility: "PUBLIC" } }, "PUBLIC").set["publicProfile.visibility"]).toBe("PUBLIC");
    expect(see({ ...child, publicProfile: { visibility: "PRAAVYO", internet: { status: "ASKED" } } }, "PRIVATE")).toMatchObject({ set: { "publicProfile.visibility": "PRIVATE" }, drop: true });
  });

  it("lets a grown-up, and a student without a school, decide alone", () => {
    const grown = { dateOfBirth: "2008-12-31" };
    expect(decidesAlone({ ...grown, status: "ACTIVE" }, now)).toBe(true);
    expect(see({ ...child, status: "INDEPENDENT" }, "PUBLIC")).not.toHaveProperty("ask");
    expect(decidesAlone({ dateOfBirth: "2009-01-02", status: "ACTIVE" }, now)).toBe(false);
    expect(decidesAlone({ status: "GRADUATED", grade: "Grade 12" }, now)).toBe(true);
    expect(decidesAlone({ status: "GRADUATED", grade: "Grade 8" }, now)).toBe(false);
  });
});
