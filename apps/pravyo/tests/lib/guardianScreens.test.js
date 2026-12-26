// Parents & Guardians: the list of students and what opens under one of them.
import GuardianCard, { guardianOptions } from "@/components/school/GuardianCard";
import GuardianRoster, { RosterRow } from "@/components/school/GuardianRoster";
import BulkCardsPage from "@/app/school/guardians/cards/page";
import ParentSummarySheet from "@/components/school/ParentSummarySheet";
import { COVERAGE_LABELS, studentLine } from "@/lib/parents/guardianRoster";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

const nothing = () => {};
const mother = (over) => ({
  id: "l1", name: "Sunita Adhikari", relationshipType: "MOTHER", phone: "9800000001", email: "", isPrimaryGuardian: true, status: "ACTIVE",
  permissions: { canViewPortfolio: true, canReceiveNotices: true, canRegisterEvents: true, canGiveConsent: true, canMessageSchool: true }, ...over,
});
const access = (accessState, over) => ({ accessState, parentIdentifier: "PRV-P-ABCDEF", contact: { email: "", phone: "9800000001" }, ...over });
const card = (guardian, state) => draw(<ul><GuardianCard guardian={guardian} studentName="Aarav Adhikari" access={state} onDo={nothing} /></ul>);
const labels = (list) => list.filter(Boolean).map(({ label }) => label);

describe("one parent", () => {
  it("is named once, with the two things a school does most", () => {
    const html = card(mother(), access("ACTIVATED"));
    const text = words(html);
    for (const part of ["Sunita Adhikari", "Mother", "9800000001", "Primary", "Connected", "PRV-P-ABCDEF"]) expect(text.split(part)).toHaveLength(2);
    expect(actions(html).filter(Boolean)).toEqual(["Show card", "Message", "Change access"]);
    // No raw codes, and nothing about what was not set up.
    expect(text).not.toMatch(/ACTIVE|SMS|No email|not configured/);
  });

  it("offers a card to a parent who has none", () => {
    const html = card(mother({ phone: "" }), access("NOT_CREATED", { parentIdentifier: null, contact: { email: "", phone: "" } }));
    expect(words(html)).toContain("No card yet");
    expect(actions(html)).toContain("Create access card");
  });

  it("offers to turn access on again when it is off", () => {
    const html = card(mother(), access("REVOKED"));
    expect(words(html)).toContain("Access turned off");
    expect(actions(html)).toContain("Turn access on");
    expect(actions(html)).not.toContain("Show card");
  });

  it("keeps the rare actions behind the three dots", () => {
    expect(labels(guardianOptions({ guardian: mother(), access: access("ACTIVATED"), firstName: "Aarav", onDo: nothing })))
      .toEqual(["Edit contact details", "Assisted view", "Reset Parent ID", "Turn off app access", "Remove from Aarav"]);
    expect(labels(guardianOptions({ guardian: mother({ phone: "" }), access: access("NOT_CREATED", { contact: { email: "", phone: "" } }), firstName: "Aarav", onDo: nothing })))
      .toEqual(["Add contact details", "Assisted view", "Remove from Aarav"]);
  });

  it("shows a removed parent only to bring them back", () => {
    const html = card(mother({ status: "REVOKED" }), null);
    expect(words(html)).toContain("Removed from Aarav");
    expect(actions(html)).toEqual(["Restore"]);
  });

  it("can still be messaged or removed while the card is loading", () => {
    expect(actions(card(mother(), null))).toContain("Message");
    expect(labels(guardianOptions({ guardian: mother(), access: null, firstName: "Aarav", onDo: nothing }))).toEqual(["Assisted view", "Remove from Aarav"]);
  });
});

describe("the list", () => {
  const row = (over) => ({ studentId: "s1", studentName: "Aarav Adhikari", grade: "Grade 1", rollNumber: "1", iemisNumber: "", coverage: "NOT_ACTIVATED", guardians: [], registrationParent: null, ...over });

  it("says the grade beside the roll number", () => {
    expect(studentLine(row())).toBe("Grade 1 · Roll 1");
    expect(studentLine(row({ rollNumber: "" }))).toBe("Grade 1");
  });

  it("opens one panel under a student, not the same details twice on a phone", () => {
    const html = draw(<table><tbody><RosterRow row={row()} expanded onSelect={nothing} onToggle={nothing} onAddGuardian={nothing} onChanged={nothing} /></tbody></table>);
    expect(html).not.toContain('data-open="true"');
    expect(words(html)).toContain("Grade 1 · Roll 1");
  });

  it("has one main button, and the rest behind the three dots", () => {
    const names = actions(draw(<GuardianRoster />));
    expect(names.slice(0, 2)).toEqual(["Print access cards", ""]);
    expect(names).not.toContain("Export CSV");
  });

  it("marks each state in Praavyo's own colours", () => {
    for (const { label, badge } of Object.values(COVERAGE_LABELS)) {
      expect(label).toBeTruthy();
      expect(badge).toMatch(/^badge-(neutral|success|warning|danger)$/);
    }
  });
});

it("says in two short lines that the cards are gone, and how to get the same ones", () => {
  const html = draw(<BulkCardsPage />);
  expect(html.match(/<p\b/g)).toHaveLength(1);
  expect(words(html)).toContain("These cards are shown only once");
  expect(words(html)).toContain("the same cards come out");
  expect(actions(html)).toEqual(["Back to Parents & Guardians"]);
});

describe("the page a school sends home", () => {
  const sheet = (patch) => draw(<ParentSummarySheet summary={{
    child: { name: "Aarav Adhikari", grade: "Grade 1", schoolName: "Test School" },
    counts: { achievements: 2, writings: 0, events: 1 }, recentAchievement: null, recentWritings: [], importantNotice: null, ...patch,
  }} />);

  it("counts what the child did, and leaves out what there is none of", () => {
    const text = words(sheet());
    expect(text).toContain("2 achievements · 1 event");
    expect(text).not.toMatch(/writing|Research|पravyo/i);
  });

  it("says so when there is nothing yet, and needs no headings for it", () => {
    const text = words(sheet({ counts: { achievements: 0, writings: 0, events: 0 } }));
    expect(text).toContain("Nothing recorded yet this year");
    expect(text).not.toContain("Latest");
  });

  it("prints a notice that needs an answer, with its last day", () => {
    const text = words(sheet({ importantNotice: { title: "School trip", preview: "We go to Lumbini.", actionDeadline: "2026-12-30T00:00:00Z", requiresConsent: true } }));
    expect(text).toContain("School trip");
    expect(text).toContain("Please answer the school by Poush 15, 2083");
  });
});
