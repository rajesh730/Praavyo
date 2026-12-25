/** Approvals: what waits for Super Admin's yes, schools first, then what organisations sent. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

import { ApprovalsList } from "@/components/admin/ApprovalsPanel";
import OrganizerApplications from "@/components/admin/OrganizerApplications";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

const school = (patch) => ({
  _id: "s1", schoolName: "Himal Academy", principalName: "Asha Rai", email: "office@himal.example", schoolPhone: "015550001",
  schoolLocation: "Suryabinayak, Bhaktapur, Bagmati Province", province: "Bagmati Province", district: "Bhaktapur", municipality: "Suryabinayak",
  website: "", establishedYear: "", status: "PENDING", createdAt: "2026-12-20T05:00:00.000Z", ...patch,
});
const offer = (patch) => ({
  kind: "EVENT", id: "e1", title: "District Singing Contest", description: "Solo singing.", audience: "STUDENTS", grades: ["Grade 6", "Grade 7", "Grade 8"],
  organizer: { name: "Sur Sangeet Music Club", phone: "9800000001", email: "hello@sur.example" }, targeting: { reachType: "DISTRICT", district: "Morang" },
  schoolNames: [], submittedAt: "2026-12-21T05:00:00.000Z", ...patch,
});
const list = (props) => draw(<ApprovalsList schools={[]} offers={[]} onDecide={() => {}} onAskSchool={() => {}} onAddPhone={() => {}} {...props} />);

it("puts schools before what organisations sent, each with how many wait", () => {
  const text = words(list({ schools: [school(), school({ _id: "s2" })], offers: [offer()] }));
  expect(text.indexOf("Schools that want to join 2")).toBeGreaterThanOrEqual(0);
  expect(text.indexOf("From organisations 1")).toBeGreaterThan(text.indexOf("Schools that want to join 2"));
});

it("leaves out a group with nothing in it, and says once when nothing waits", () => {
  expect(words(list({ schools: [school()] }))).not.toContain("From organisations");
  expect(words(list({ offers: [offer()] }))).not.toContain("Schools that want to join");
  expect(words(list({})).match(/Nothing waiting/g)).toHaveLength(1);
});

it("shows only what a school told us, with a number to call", () => {
  const html = list({ schools: [school()] });
  expect(linkTo(html, "015550001")).toBe("tel:015550001");
  expect(words(html)).toContain("Suryabinayak, Bhaktapur");
  expect(words(html)).not.toMatch(/N\/A|PENDING|Website|Since/);
  expect(actions(html)).toEqual(expect.arrayContaining(["Approve", "Reject"]));
});

it("asks for the phone first when it is missing, because such a school cannot be approved", () => {
  const html = list({ schools: [school({ schoolPhone: "" })] });
  expect(actions(html)).toContain("Add phone");
  expect(actions(html)).not.toContain("Approve");
});

it("says the grades of an offer as a range", () => {
  expect(words(list({ offers: [offer()] }))).toContain("Students, Grades 6–8");
  expect(words(list({ offers: [offer({ grades: [] })] }))).toContain("Students, every grade");
  expect(words(list({ offers: [offer({ audience: "TEACHERS" })] }))).toContain("Teachers");
});

describe("organisations that want to join", () => {
  const application = (patch) => ({
    id: "a1", organizationName: "Everest Dance Studio", organizationType: "Dance school", contactName: "Deepa Karki", phone: "9800000099", email: "deepa@everest.example",
    district: "Kaski", purpose: "We look for young dancers.", interests: [{ category: "DANCE", item: "Folk dance" }], website: "", evidenceUrl: "", createdAt: "2026-12-22T05:00:00.000Z", ...patch,
  });
  const applications = (rows) => draw(<OrganizerApplications applications={rows} onReviewed={() => {}} />);

  it("shows who asks, what for, and how to reach them", () => {
    const html = applications([application()]);
    expect(words(html)).toContain("Want to join 1");
    expect(words(html)).toContain("We look for young dancers.");
    expect(words(html)).toContain("Folk dance");
    expect(linkTo(html, "9800000099")).toBe("tel:9800000099");
    expect(words(html)).not.toMatch(/Website|Evidence/);
    expect(actions(html).slice(-2)).toEqual(["Approve", "Decline"]);
  });

  it("opens only a real web address", () => {
    const html = applications([application({ website: "https://everest.example", evidenceUrl: "javascript:alert(1)" })]);
    expect(linkTo(html, "everest.example")).toBe("https://everest.example");
    expect(html).not.toContain('href="javascript:');
  });

  it("is not there when nobody asks", () => {
    expect(applications([])).toBe("");
  });
});
