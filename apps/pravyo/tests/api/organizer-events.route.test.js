jest.mock("@/lib/auth/authz", () => ({
  requireApiSession: jest.fn(),
}));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Event", () => ({
  __esModule: true,
  default: { create: jest.fn(), find: jest.fn() },
}));
jest.mock("@/models/EventSchoolInvitation", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));
jest.mock("@/models/User", () => ({
  __esModule: true,
  default: { countDocuments: jest.fn() },
}));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: jest.fn() }));
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn() }));
jest.mock("@/lib/events/eventRealtime", () => ({ publishEventRealtimeUpdate: jest.fn() }));
jest.mock("@/lib/events/eventInvitations", () => {
  const actual = jest.requireActual("@/lib/events/eventInvitations");
  return { ...actual, syncEventSchoolInvitations: jest.fn() };
});
jest.mock("@/lib/talent/organizerReviews", () => ({
  assertActiveOrganizer: jest.fn(),
  announceSubmission: jest.fn(),
}));

import { requireApiSession } from "@/lib/auth/authz";
import Event from "@/models/Event";
import User from "@/models/User";
import { POST } from "@/app/api/organizer/events/route";
import { announceSubmission } from "@/lib/talent/organizerReviews";
import { eventTargetsSchool, syncEventSchoolInvitations } from "@/lib/events/eventInvitations";

const FUTURE_DATE = "2027-03-20";

function request(body) {
  return new Request("http://localhost/api/organizer/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function createdEvent(overrides = {}) {
  return {
    _id: "507f1f77bcf86cd799439012",
    title: "Test event",
    description: "Test description",
    date: new Date(FUTURE_DATE),
    registrationDeadline: null,
    eventType: "COMPETITION",
    status: "PENDING",
    visibility: "INVITED",
    lifecycleStatus: "ACTIVE",
    eventWorkflowStatus: "DRAFT",
    eligibleGrades: [],
    targeting: { reachType: "NATIONWIDE" },
    createdAt: new Date(),
    ...overrides,
  };
}

describe("organizer event submission", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireApiSession.mockResolvedValue({
      session: {
        user: { id: "organizer-1", role: "ORGANIZER", status: "APPROVED" },
      },
    });
    User.countDocuments.mockResolvedValue(0);
    Event.create.mockImplementation(async (payload) => createdEvent(payload));
  });

  it("sends a nationwide singing competition to Praavyo, telling no school yet", async () => {
    const response = await POST(
      request({
        title: "Nepal Music Academy Singing Competition",
        description: "A singing opportunity for school students across Nepal.",
        eventType: "COMPETITION",
        date: FUTURE_DATE,
        targeting: { reachType: "NATIONWIDE" },
        participationFormat: "INDIVIDUAL",
      })
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.data.event.title).toContain("Singing Competition");
    expect(Event.create).toHaveBeenCalledWith(expect.objectContaining({
      ownerType: "ORGANIZER",
      eventOwnershipType: "ORGANIZER_EVENT",
      status: "PENDING",
      visibility: "INVITED",
      eventType: "COMPETITION",
      targeting: expect.objectContaining({ reachType: "NATIONWIDE" }),
    }));
    expect(announceSubmission).toHaveBeenCalledWith(expect.objectContaining({ kind: "EVENT" }));
    expect(syncEventSchoolInvitations).not.toHaveBeenCalled();
  });

  it("submits an AI and programming team opportunity for one district", async () => {
    const response = await POST(
      request({
        title: "InfoBytes Nepal AI and Programming Opportunity",
        description: "A practical learning workshop for students interested in AI and programming.",
        eventType: "WORKSHOP",
        date: FUTURE_DATE,
        registrationDeadline: "2027-03-01",
        targeting: { reachType: "DISTRICT", district: "Bhaktapur" },
        participationFormat: "TEAM",
        minTeamSize: 2,
        maxTeamSize: 4,
        eligibleGrades: ["Class 8", "Class 9", "Class 10"],
      })
    );

    expect(response.status).toBe(201);
    expect(Event.create).toHaveBeenCalledWith(expect.objectContaining({
      eventType: "WORKSHOP",
      participationFormat: "TEAM",
      minTeamSize: 2,
      maxTeamSize: 4,
      targeting: expect.objectContaining({ reachType: "DISTRICT", district: "Bhaktapur" }),
    }));
  });

  it("matches geographic targeting without exposing the event to another district", () => {
    const event = { targeting: { reachType: "DISTRICT", district: "Bhaktapur" } };
    expect(eventTargetsSchool(event, { _id: "school-a", district: "bhaktapur" })).toBe(true);
    expect(eventTargetsSchool(event, { _id: "school-b", district: "Kathmandu" })).toBe(false);
  });
});
