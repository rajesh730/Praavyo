// A student's own progress: a theme written only in Nepali still has its words.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { draw, words } from "../helpers/drawnScreen";

jest.mock("next/navigation", () => ({ usePathname: () => "/student/learning/progress" }));
// Every subject drawn open, as after a tap.
jest.mock("react", () => {
  const react = jest.requireActual("react");
  return { ...react, useState: (start) => react.useState(start === false ? true : start) };
});

import { ProgressSubjects } from "@/components/cas/StudentProgress";

const subject = (theme, outcome) => ({
  subject: { id: "s1", titleEn: "Nepali", titleNe: "नेपाली" },
  totals: { assessedCount: 1, outcomeCount: 1, percent: 87.5, grade: "A" },
  themes: [{ key: "T1", ...theme, totals: { percent: 86.36, grade: "A" }, outcomes: [{ code: "NEP-T01-01", ...outcome, level: 3 }] }],
});

it("shows the Nepali name of a theme and an outcome that have no English one", () => {
  const text = words(draw(<ProgressSubjects subjects={[subject({ titleEn: "", titleNe: "म र मेरो परिवार" }, { titleEn: "", titleNe: "उपयुक्त भाषाको प्रयोग" })]} />));
  expect(text).toContain("म र मेरो परिवार");
  expect(text).toContain("3 उपयुक्त भाषाको प्रयोग");
});

it("keeps English where there is English", () => {
  const text = words(draw(<ProgressSubjects subjects={[subject({ titleEn: "My Daily Life", titleNe: "मेरो दैनिक जीवन" }, { titleEn: "Tell the time", titleNe: "समय भन्न" })]} />));
  expect(text).toContain("My Daily Life");
  expect(text).toContain("3 Tell the time");
  expect(text).not.toContain("मेरो दैनिक जीवन");
});

it("no screen picks the English text alone, which leaves Nepali subjects blank", () => {
  const files = ["app", "components", "lib", "../../packages/cas/components", "../../packages/cas/lib"].flatMap((folder) =>
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
      .map((entry) => join(entry.parentPath, entry.name)));
  expect(files.length).toBeGreaterThan(500);
  expect(files.filter((file) => /pick\w* = \(en\) => en\b/.test(readFileSync(file, "utf8")))).toEqual([]);
});
