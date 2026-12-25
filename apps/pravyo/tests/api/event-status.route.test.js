// A school approves an event a teacher wrote: families hear what, when and where.
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn(() => Promise.resolve()));
jest.mock("@/models/Event", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/lib/talent/organizerReviews", () => ({ decideReview: jest.fn() }));
jest.mock("@/lib/events/eventInvitations", () => ({ syncEventSchoolInvitations: jest.fn() }));
jest.mock("@/lib/events/eventRealtime", () => ({ publishEventRealtimeUpdate: jest.fn() }));
jest.mock("@/lib/events/eventNotices", () => ({ ensureEventNotice: jest.fn() }));

import { requireApiSession } from "@/lib/auth/authz";
import { ensureEventNotice } from "@/lib/events/eventNotices";
import Event from "@/models/Event";
import { PUT } from "@/app/api/events/[id]/status/route";

const decide = (status) => PUT(new Request("http://localhost/x", { method: "PUT", body: JSON.stringify({ status }) }), { params: Promise.resolve({ id: "e1" }) });

beforeEach(() => {
  jest.clearAllMocks();
  requireApiSession.mockResolvedValue({ session: { user: { id: "s1", role: "SCHOOL_ADMIN" } } });
  Event.findById.mockResolvedValue({
    _id: "e1", school: "s1", eventScope: "SCHOOL", title: "Quiz 2083", description: "Teams of three.", date: "2026-12-30T00:00:00Z",
    startTime: "10:00", location: "School hall", eligibleGrades: ["Grade 4", "Grade 5"], save: jest.fn(),
  });
});

it("tells families about the event itself, not where to look for it", async () => {
  expect((await decide("APPROVED")).status).toBe(200);
  const { title, content } = ensureEventNotice.mock.calls[0][0];
  expect(title).toBe("New event: Quiz 2083");
  expect(content).toContain("Teams of three.");
  expect(content).toContain("Place: School hall");
  expect(content).toContain("Grades 4–5");
  expect(content).not.toMatch(/Student Events|follow updates/);
});

it("tells nobody when the event is sent back", async () => {
  await decide("REJECTED");
  expect(ensureEventNotice).not.toHaveBeenCalled();
});
