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

describe("choosing the subject", () => {
  const some = (count) => Array.from({ length: count }, (_, at) => ({ ...subject, id: `s${at}`, titleEn: `Subject ${at + 1}` }));
  const pick = (count) => { const subjects = some(count); return draw({ subjects, subject: subjects[0] }); };

  it("has a button each for a few subjects", () => {
    expect(pick(3).match(/>Subject \d<\/button>/g)).toHaveLength(3);
    expect(pick(3)).not.toContain("<select");
  });

  it("has one list for many, so the marks stay near the top and none is hidden at the side", () => {
    expect(pick(9).match(/<option/g)).toHaveLength(9);
    expect(pick(9)).not.toMatch(/>Subject \d<\/button>/);
  });

  it("asks nothing when there is only one", () => {
    expect(pick(1)).not.toMatch(/<select|>Subject \d<\/button>/);
  });
});
