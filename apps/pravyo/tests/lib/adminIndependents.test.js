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
  schoolName: "Himal Academy", profilePublic: false, blockReason: "", joinedAt: "2026-12-01T09:00:00Z", headline: "", bio: "", lastSignInAt: null, events: [], certificates: [], writingCount: 0, portfolio: [], photos: [], talents: [], activity: [], ...patch,
});

it("has two tabs, and shows how many new students joined", () => {
  const link = ADMIN_NAV_LINKS.find(({ name }) => name === "Independent Students");
  expect(link.tabs).toEqual([["Students", "/admin/independent-students"], ["Schools to approach", "/admin/independent-students?tab=schools"]]);
  expect(linkIndicator(link, (key) => (key === "admin.independentStudents" ? { count: 3 } : undefined))).toEqual({ count: 3 });
});

describe("the list", () => {
  const counts = (patch) => draw(<StudentCounts summary={{ students: 9, joinedEvent: 4, connected: 2, blocked: 0, toRead: 0, ...patch }} onBlocked={nothing} onToRead={nothing} />);

  it("says how many in one line, without zeros", () => {
    expect(words(counts())).toBe("9 students · 4 joined an event · 2 now in a school");
    expect(words(counts({ students: 1, joinedEvent: 0, connected: 0 }))).toBe("1 student");
    expect(counts({ students: 0, joinedEvent: 0, connected: 0 })).toBe("");
  });

  it("opens the blocked ones from their number, when there are any", () => {
    expect(actions(counts())).toEqual([]);
    expect(buttonOf(counts({ blocked: 1 }), "1 blocked")).toBeDefined();
    expect(buttonOf(counts({ toRead: 2 }), "2 to read")).toBeDefined();
    expect(words(draw(<ul><StudentRow student={student({ toRead: 1 })} /></ul>))).toContain("Writing to read");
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
    const html = draw(<SchoolsToApproach schools={schools} />);
    expect(actions(html)).toEqual(["School 1 On Praavyo 7 students", "School 2 6 students", "School 3 5 students", "School 4 4 students", "School 5 3 students", "School 6 2 students", "School 7 1 student"]);
    expect(words(html)).toContain("never the students' names");
    expect(html).toContain('href="/admin/independent-students?school=School%201"');
  });

  it("is not there when no student wrote a school", () => {
    expect(draw(<SchoolsToApproach schools={[]} />)).toBe("");
  });
});

describe("one student", () => {
  const page = (patch) => draw(<StudentView student={student(patch)} onDone={nothing} onChanged={nothing} />);
  const parts = (html) => [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gs)].map(([, inner]) => words(inner));

  it("has every part in the same place, also when it is empty", () => {
    expect(parts(page())).toEqual(["Photos", "Writing", "Events", "Certificates", "Portfolio", "Recent activity"]);
    expect(words(page())).toMatch(/No photos yet.*No public writing yet.*No events joined yet.*No certificates yet.*Not shown while the profile is private.*No activity yet/);
    expect(parts(page({ certificates: [{ id: "c1", title: "Winner", organisation: "", date: null, url: "/x" }] }))).toContain("Certificates 1");
    expect(words(page({ profilePublic: true }))).toContain("Nothing in the portfolio yet");
  });

  it("shows the photos, and one sent before approval ended can still be decided", () => {
    const html = page({ newPhoto: true, photos: [{ url: "/api/media/r2/a", assetId: "a", label: "New profile photo", state: "PENDING" }, { url: "/api/media/r2/b", label: "The river", from: "Writing" }] });
    expect(html).toContain('src="/api/media/r2/a"');
    expect(words(html)).toContain("New profile photo Waiting Approve Return The river Writing");
  });

  it("lists talents and what happened lately", () => {
    const html = words(page({ talents: ["Singing", "Chess"], activity: [{ id: "x", what: "Signed in", about: "Chrome", failed: false, at: "2026-12-02T09:00:00Z" }] }));
    expect(html).toContain("Talents Singing, Chess");
    expect(html).toContain("Signed in · Chrome");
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
  expect(words(html)).not.toMatch(/Delete|PRV-|To read/);
  expect(words(draw(<WritingList items={[{ ...writing, toRead: true }]} onOpen={nothing} />))).toContain("To read");
});
