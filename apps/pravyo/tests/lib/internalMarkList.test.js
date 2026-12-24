import { renderToStaticMarkup } from "react-dom/server";
import PhoneMarkList from "@pravyo/cas/components/internal-exam/PhoneMarkList";

const TH = { key: "TH", part: "theory", label: "TH", fullMarks: 50 };
const PROJECT = { key: "proj", part: "internal", label: "Project", fullMarks: 50 };
const subject = { id: "nep", titleEn: "Nepali", titleNe: "नेपाली", columns: [TH, PROJECT] };
const rows = [{ student: { id: "s1", name: "Ram", rollNumber: 1, takes: ["nep"] }, invalid: new Set() }];

const draw = (over) => renderToStaticMarkup(
  <PhoneMarkList
    t={(en) => en} subjects={[subject]} subject={subject} columns={[TH]} rows={rows} readOnly={false}
    cellText={() => ""} isDirty={() => false} status={() => null}
    ngHere notAttempted={() => false} onNotAttempted={() => {}} {...over}
  />,
).replace(/&#x27;/g, "'");

it("offers NG, not Absent, beside the written mark", () => {
  const html = draw();
  expect(html).toMatch(/aria-pressed="false" aria-label="Ram didn't attempt the exam"[^>]*>NG<\/button>/);
  expect(html).toContain("<input");
  expect(html).not.toMatch(/absent/i);
});

it("says the student didn't attempt it, and hides the box, once NG is chosen", () => {
  const html = draw({ notAttempted: () => true, cellText: () => "NG" });
  expect(html).toContain("Didn't attempt");
  expect(html).toMatch(/aria-pressed="true"/);
  expect(html).not.toContain("<input");
});

it("keeps the internal boxes open, without an NG button, when only the written paper was missed", () => {
  const html = draw({ columns: [PROJECT], ngHere: false, notAttempted: () => true });
  expect(html).toContain("<input");
  expect(html).not.toContain("NG");
});

it("shows NG as plain text once marks are locked", () => {
  const html = draw({ readOnly: true, notAttempted: () => true, cellText: () => "NG" });
  expect(html).toContain("NG");
  expect(html).not.toContain("<button");
});
