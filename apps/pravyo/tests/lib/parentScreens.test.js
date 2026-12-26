import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

let mockTab = null;
let mockLocale = "en";
jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
  useSearchParams: () => ({ get: () => mockTab }),
  usePathname: () => "/parent",
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("next-auth/react", () => ({ signOut: jest.fn() }));
jest.mock("@/components/parent/ParentAppContext", () => ({
  useParentApp: () => ({
    t: jest.requireActual("@/lib/parents/parentI18n").createTranslator(mockLocale),
    parent: { name: "Mina", phone: "9800000000" },
    preferences: { language: mockLocale, calendarPreference: "BS", notifications: {} },
    updatePreferences: jest.fn(),
    childList: [{}, {}],
  }),
}));

import { redirect } from "next/navigation";
import { NoticeRows } from "@/app/parent/page";
import ParentJourneyPage from "@/app/parent/journey/page";
import { ParentSettings } from "@/app/parent/settings/page";
import { isPrize, isResultOut } from "@/lib/events/certificates";
import { formatRelativeShort } from "@/lib/parents/parentFormat";
import { createTranslator } from "@/lib/parents/parentI18n";

const draw = (tab, locale = "en") => { mockTab = tab; mockLocale = locale; return renderToStaticMarkup(<ParentSettings />); };

it("splits Settings into four tabs, without SMS", () => {
  expect(draw(null)).toContain("Simple Parent Mode");
  const alerts = draw("notifications");
  expect(alerts).toContain("Alerts on this phone");
  expect(alerts).not.toContain("SMS");
  expect(draw("school")).toContain("/parent/transfer");
  expect(draw("school")).toContain("/parent/feedback");
  expect(draw("account")).toContain("Children connected: 2");
});

it("offers the two languages, and the two calendars, side by side", () => {
  expect(draw(null).match(/"mt-3 grid grid-cols-2 gap-3"/g)).toHaveLength(2);
});

it("shows bigger letters, not a translation, beside Simple Parent Mode", () => {
  expect(draw(null)).toContain("lucide-a-large-small");
  expect(draw(null)).not.toContain("lucide-languages");
});

it("shows Settings in Nepali", () => {
  for (const tab of ["notifications", "account"]) {
    const words = draw(tab, "ne").replace(/<[^>]+>/g, " ").replace(/Mina|Praavyo|iPhone|Home Screen/g, "");
    expect(words).not.toMatch(/[A-Za-z]{3,}/);
  }
});

it("lists each new notice on one line that opens it", () => {
  const html = renderToStaticMarkup(<NoticeRows t={createTranslator("en")} calendar="AD" notices={[{ id: "n1", title: "Holiday", href: "/parent/notices/n1", occurredAt: "2026-11-01" }]} />);
  expect(html).toContain("Holiday");
  expect(html).toContain("/parent/notices/n1");
});

it("opens the Journey inside My Child from old links", () => {
  ParentJourneyPage();
  expect(redirect).toHaveBeenCalledWith("/parent/child?tab=journey");
});

it("counts a prize only when its result is out and it is not just taking part", () => {
  expect(isResultOut({ event: { resultsPublished: false } })).toBe(false);
  expect(isResultOut({ event: { resultsPublished: true } })).toBe(true);
  expect(isResultOut({ event: { resultsPublished: true }, certificateRevokedAt: new Date() })).toBe(false);
  expect(isPrize({ placement: "PARTICIPANT" })).toBe(false);
  expect(isPrize({ placement: "WINNER" })).toBe(true);
});

it("writes short times in Nepali", () => {
  expect(formatRelativeShort(new Date(Date.now() - 3 * 60000), "ne")).toBe("३ मिनेट");
  expect(formatRelativeShort(new Date(Date.now() - 3 * 60000))).toBe("3m");
});

it("writes an older day in the reader's calendar", () => {
  expect(formatRelativeShort("2026-02-10", "en", "BS")).toBe("Magh 27");
  expect(formatRelativeShort("2026-02-10", "en", "AD")).toBe("Feb 10");
});

it("has a Nepali text for every English one", () => {
  const source = readFileSync("lib/parents/parentI18n.js", "utf8");
  const keys = [...source.matchAll(/^ {2}"([\w.]+)":/gm)].map((match) => match[1]);
  const seen = keys.reduce((count, key) => ({ ...count, [key]: (count[key] || 0) + 1 }), {});
  expect(Object.keys(seen).filter((key) => seen[key] !== 2)).toEqual([]);
});
