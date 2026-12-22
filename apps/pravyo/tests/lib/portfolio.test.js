jest.mock("@/models/Student", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: {} }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({
  __esModule: true,
  PORTFOLIO_KINDS: ["COURSE", "AWARD", "COMPETITION", "PROJECT", "SKILL", "VOLUNTEERING", "LEADERSHIP", "INTERNSHIP", "JOB", "EXPERIENCE", "OTHER"],
  default: {},
}));

import {
  cleanPortfolioInput,
  portfolioContentChanged,
  portfolioTrust,
  serializePortfolioEntry,
} from "@/lib/portfolio/portfolio";

describe("portfolio entry input", () => {
  it("cleans a valid entry and defaults an unknown kind to OTHER", () => {
    const { value, error } = cleanPortfolioInput({
      kind: "award",
      title: "  District   Science Fair  ",
      organisation: "Kaski DEO",
      startDate: "2025-02-10",
      link: "https://example.org/fair",
    });
    expect(error).toBeUndefined();
    expect(value).toMatchObject({ kind: "AWARD", title: "District Science Fair", organisation: "Kaski DEO", link: "https://example.org/fair" });
    expect(value.startDate).toEqual(new Date("2025-02-10"));
    expect(cleanPortfolioInput({ kind: "nonsense", title: "x" }).value.kind).toBe("OTHER");
  });

  it("rejects a missing title, bad dates, reversed dates and non-web links", () => {
    expect(cleanPortfolioInput({ title: "  " }).error).toMatch(/title/);
    expect(cleanPortfolioInput({ title: "x", startDate: "not a date" }).error).toMatch(/start date/);
    expect(cleanPortfolioInput({ title: "x", startDate: "2025-05-01", endDate: "2025-01-01" }).error).toMatch(/before/);
    expect(cleanPortfolioInput({ title: "x", link: "javascript:alert(1)" }).error).toMatch(/https/);
    expect(cleanPortfolioInput({ title: "x", link: "example.org" }).error).toMatch(/https/);
    expect(cleanPortfolioInput(null).error).toBeTruthy();
  });

  it("accepts work experience and keeps visibility explicit", () => {
    expect(cleanPortfolioInput({ kind: "experience", title: "Science teacher", visibility: "public" }).value)
      .toMatchObject({ kind: "EXPERIENCE", visibility: "PUBLIC" });
    expect(cleanPortfolioInput({ title: "Private note", visibility: "unknown" }).error).toMatch(/private or public/);
  });
});

describe("portfolio verification rules", () => {
  const entry = { kind: "AWARD", title: "Fair", organisation: "", description: "", startDate: new Date("2025-02-10"), endDate: null, link: "" };

  it("treats a change to vouched-for content as a change", () => {
    expect(portfolioContentChanged(entry, { ...entry })).toBe(false);
    expect(portfolioContentChanged(entry, { ...entry, startDate: new Date("2025-02-10") })).toBe(false);
    expect(portfolioContentChanged(entry, { ...entry, title: "Fair (1st)" })).toBe(true);
    expect(portfolioContentChanged(entry, { ...entry, startDate: new Date("2025-03-01") })).toBe(true);
  });

  it("is VERIFIED only when the verification says so", () => {
    expect(portfolioTrust({ verification: { status: "VERIFIED" } })).toBe("VERIFIED");
    expect(portfolioTrust({ verification: { status: "REQUESTED" } })).toBe("SELF_ADDED");
    expect(portfolioTrust({})).toBe("SELF_ADDED");
  });

  it("never sends the emailed link's secret to the browser", () => {
    const row = serializePortfolioEntry({ _id: "e1", title: "Fair", verification: { status: "REQUESTED", tokenHash: "secret", issuerEmail: "a@b.org" } });
    expect(JSON.stringify(row)).not.toContain("secret");
    expect(row.verification.issuerEmail).toBe("a@b.org");
  });
});
