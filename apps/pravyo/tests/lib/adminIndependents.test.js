/** Super Admin → Independent Students: who joined without a school. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));

import { SchoolsToApproach, StudentCounts, StudentRow } from "@/components/admin/IndependentStudentsPanel";
import { StudentView } from "@/components/admin/IndependentStudentDetails";
import { WritingList } from "@/components/admin/IndependentWritingList";
import { ADMIN_NAV_LINKS, linkIndicator } from "@/components/navigation/appNavigation";
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

const nothing = () => {};
const student = (patch) => ({
  id: "s1", name: "Sita Gurung", grade: "Grade 6", photoUrl: "", status: "INDEPENDENT", platformStudentId: "PRV-10000", email: "sita@mail.example", emailConfirmed: true, phone: "", parentPhone: "9800000001",
  schoolName: "Himal Academy", profilePublic: false, blockReason: "", joinedAt: "2026-12-01T09:00:00Z", headline: "", bio: "", lastSignInAt: null, events: [], certificates: [], writingCount: 0, portfolio: [], ...patch,
});

it("has Students, Writing and Photos in one row, and counts a waiting photo once", () => {
  const link = ADMIN_NAV_LINKS.find(({ name }) => name === "Independent Students");
  expect(link.tabs).toEqual([["Students", "/admin/independent-students"], ["Writing", "/admin/independent-students?tab=writing"], ["Photos", "/admin/independent-students?tab=photos"]]);
  expect(linkIndicator(link, (key) => ({ count: key === "admin.studentPhotos" ? 3 : 0 })).count).toBe(3);
});

describe("the list", () => {
  const counts = (patch) => draw(<StudentCounts summary={{ students: 9, joinedEvent: 4, connected: 2, blocked: 0, ...patch }} onBlocked={nothing} />);

  it("says how many in one line, without zeros", () => {
    expect(words(counts())).toBe("9 students · 4 joined an event · 2 now in a school");
    expect(words(counts({ students: 1, joinedEvent: 0, connected: 0 }))).toBe("1 student");
    expect(counts({ students: 0, joinedEvent: 0, connected: 0 })).toBe("");
  });

  it("opens the blocked ones from their number, when there are any", () => {
    expect(actions(counts())).toEqual([]);
    expect(buttonOf(counts({ blocked: 1 }), "1 blocked")).toBeDefined();
  });

  it("has a row for each student that opens their page", () => {
    const html = draw(<ul><StudentRow student={student({ profilePublic: true })} /></ul>);
    const text = "Sita Gurung Public profile Grade 6 · Himal Academy · joined Dec 1, 2026";
    expect(words(html)).toContain(text);
    expect(html).toContain('href="/admin/independent-students/s1"');
    expect(words(draw(<ul><StudentRow student={student({ schoolName: "" })} /></ul>))).not.toMatch(/Public profile|· ·/);
  });
});

describe("schools to approach", () => {
  const schools = Array.from({ length: 7 }, (_, i) => ({ name: `School ${i + 1}`, students: 7 - i, onPraavyo: i === 0 }));

  it("shows the ones most students wrote, and warns about the names", () => {
    const html = draw(<SchoolsToApproach schools={schools} onChoose={nothing} />);
    expect(actions(html)).toEqual(["School 1 On Praavyo 7 students", "School 2 6 students", "School 3 5 students", "School 4 4 students", "School 5 3 students", "Show 2 more"]);
    expect(words(html)).toContain("never the students' names");
  });

  it("is not there when no student wrote a school", () => {
    expect(draw(<SchoolsToApproach schools={[]} onChoose={nothing} />)).toBe("");
  });
});

describe("one student", () => {
  const page = (patch, tab = "ALL") => draw(<StudentView student={student(patch)} tab={tab} setTab={nothing} onDone={nothing} onWritingDeleted={nothing} />);
  const tabs = (html) => [...html.matchAll(/role="tab"[^>]*>(.*?)<\/button>/gs)].map(([, inner]) => words(inner));

  it("has no tabs for what is not there", () => {
    expect(tabs(page())).toEqual([]);
    expect(tabs(page({ certificates: [{ id: "c1", title: "Winner", organisation: "", date: null, url: "/x" }], writingCount: 2 }))).toEqual(["Details", "Certificates 1", "Writing 2"]);
  });

  it("says what is known, with numbers that can be called", () => {
    const html = page({ schoolName: "" });
    expect(words(html)).toContain("Praavyo ID PRV-10000");
    expect(linkTo(html, "9800000001")).toBe("tel:9800000001");
    expect(words(html)).not.toMatch(/School they wrote|Last sign-in|Headline/);
    expect(words(page({ parentPhone: "" }))).toContain("Parent's phone Not added");
  });
});

it("reads writing as a card, and Delete is asked for only after opening it", () => {
  const writing = { id: "w1", title: "The river", content: "Every morning I walk to the river.", coverImage: null, postedAt: "2026-12-02T09:00:00Z", author: { name: "Sita Gurung", grade: "Grade 6", platformStudentId: "PRV-10000" } };
  const html = draw(<WritingList items={[writing]} onOpen={nothing} />);
  expect(actions(html)).toHaveLength(1);
  expect(words(html)).toContain("Grade 6 · Dec 2, 2026");
  expect(words(html)).not.toMatch(/Delete|PRV-/);
});
