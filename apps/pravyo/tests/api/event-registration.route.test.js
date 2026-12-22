jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Event", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/EventSchoolInvitation", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: jest.fn() }));
jest.mock("@/lib/events/eventRealtime", () => ({ publishEventRealtimeUpdate: jest.fn() }));
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn() }));

import { requireApiSession } from "@/lib/auth/authz";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import { PUT } from "@/app/api/events/[id]/registration/route";

const EVENT_ID = "507f1f77bcf86cd799439012";

function request(action) {
  return new Request(`http://localhost/api/events/${EVENT_ID}/registration`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
}

function context() {
  return { params: Promise.resolve({ id: EVENT_ID }) };
}

function event(overrides = {}) {
  return {
    _id: EVENT_ID,
    status: "APPROVED",
    lifecycleStatus: "ACTIVE",
    eventScope: "PLATFORM",
    ownerType: "ORGANIZER",
    ownerId: "organizer-1",
    createdBy: "organizer-1",
    title: "Singing Competition",
    date: new Date("2099-03-20T12:00:00"),
    registrationDeadline: new Date("2099-03-01T12:00:00"),
    eventWorkflowStatus: "OPEN_FOR_REGISTRATION",
    registrationClosedAt: null,
    registrationClosedBy: null,
    registrationClosedReason: "",
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("organizer registration control", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    requireApiSession.mockResolvedValue({ session: { user: { id: "organizer-1", role: "ORGANIZER" } } });
    EventSchoolInvitation.find.mockReturnValue({ distinct: jest.fn().mockResolvedValue([]) });
  });

  it("lets the owning organizer stop registration early", async () => {
    const record = event();
    Event.findById.mockResolvedValue(record);

    const response = await PUT(request("close"), context());

    expect(response.status).toBe(200);
    expect(record.registrationClosedReason).toBe("ORGANIZER");
    expect(record.eventWorkflowStatus).toBe("REGISTRATION_CLOSED");
    expect(record.save).toHaveBeenCalled();
  });

  it("blocks another organizer from changing registration", async () => {
    requireApiSession.mockResolvedValue({ session: { user: { id: "organizer-2", role: "ORGANIZER" } } });
    const record = event();
    Event.findById.mockResolvedValue(record);

    const response = await PUT(request("close"), context());

    expect(response.status).toBe(403);
    expect(record.save).not.toHaveBeenCalled();
  });

  it("does not reopen after the event date has passed", async () => {
    const record = event({
      date: new Date("2020-03-20T12:00:00"),
      registrationClosedAt: new Date("2020-03-01T12:00:00"),
      registrationClosedReason: "ORGANIZER",
    });
    Event.findById.mockResolvedValue(record);

    const response = await PUT(request("reopen"), context());

    expect(response.status).toBe(409);
    expect(record.save).not.toHaveBeenCalled();
  });
});
