jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (work) => work() }));
jest.mock("@/lib/parents/parentAccess", () => ({ requireParentChild: jest.fn() }));
jest.mock("@/lib/events/eventInvitations", () => ({ joinedEventIds: jest.fn() }));
jest.mock("@/lib/events/eventRealtime", () => ({ publishEventRealtimeUpdate: jest.fn() }));
jest.mock("@/lib/events/schoolEntry", () => ({ enterSchoolStudent: jest.fn(), leaveSchoolEntry: jest.fn() }));
jest.mock("@/lib/notifications/eventRegistrationNotifications", () => ({
  notifyFamilyEntry: jest.fn(),
  notifyFamilyLeft: jest.fn(),
}));
jest.mock("@/lib/events/eventCapacityLock", () => ({
  acquireEventCapacityLock: jest.fn(),
  releaseEventCapacityLock: jest.fn().mockResolvedValue(),
  EventCapacityBusyError: class extends Error {},
}));
jest.mock("@/models/Event", () => ({ __esModule: true, default: { findOne: jest.fn() } }));

import { requireParentChild } from "@/lib/parents/parentAccess";
import { joinedEventIds } from "@/lib/events/eventInvitations";
import { enterSchoolStudent, leaveSchoolEntry } from "@/lib/events/schoolEntry";
import { notifyFamilyEntry, notifyFamilyLeft } from "@/lib/notifications/eventRegistrationNotifications";
import { acquireEventCapacityLock, releaseEventCapacityLock } from "@/lib/events/eventCapacityLock";
import Event from "@/models/Event";
import { DELETE, POST } from "@/app/api/parent/events/[id]/register/route";
import { errorResponse } from "@/lib/infrastructure/apiResponse";

const EVENT_ID = "7777777777777777777777e1";
const CHILD = "1111111111111111111111a1";
const SCHOOL = "5555555555555555555555s1";
const DAY = 86400000;
const context = () => ({ params: Promise.resolve({ id: EVENT_ID }) });
const request = (method = "POST") =>
  new Request(`http://localhost/api/parent/events/${EVENT_ID}/register`, { method, body: JSON.stringify({ studentId: CHILD }) });

function openEvent(overrides = {}) {
  const event = {
    _id: EVENT_ID,
    title: "Art Competition",
    status: "APPROVED",
    lifecycleStatus: "ACTIVE",
    eventWorkflowStatus: "OPEN_FOR_REGISTRATION",
    date: new Date(Date.now() + 14 * DAY),
    registrationDeadline: new Date(Date.now() + 7 * DAY),
    participationFormat: "INDIVIDUAL",
    ...overrides,
  };
  Event.findOne.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ _id: EVENT_ID }) }) });
  acquireEventCapacityLock.mockResolvedValue({ token: "lock", event });
  return event;
}

beforeEach(() => {
  jest.clearAllMocks();
  releaseEventCapacityLock.mockResolvedValue();
  joinedEventIds.mockResolvedValue([]);
  requireParentChild.mockResolvedValue({
    parent: { _id: "parent-1", name: "Sita Sharma", phone: "9800000000" },
    student: { _id: CHILD, name: "Aayush Sharma", grade: "Grade 8", school: SCHOOL },
    context: { studentId: CHILD },
  });
  enterSchoolStudent.mockResolvedValue({ status: 200, data: { status: "APPROVED" }, joined: true });
  leaveSchoolEntry.mockResolvedValue({ status: 200, data: { status: "WITHDRAWN" } });
});

describe("a parent registers their child", () => {
  it("needs the school's permission for this guardian", async () => {
    requireParentChild.mockResolvedValue({ error: errorResponse(403, "Not allowed", "PERMISSION_DENIED") });
    expect((await POST(request(), context())).status).toBe(403);
    expect(requireParentChild).toHaveBeenCalledWith(CHILD, "canRegisterEvents");
    expect(enterSchoolStudent).not.toHaveBeenCalled();
  });

  it("puts the child straight on the list, with no approval, and tells the family", async () => {
    openEvent();
    const res = await POST(request(), context());
    expect(res.status).toBe(201);
    expect((await res.json()).data.status).toBe("APPROVED");
    expect(enterSchoolStudent).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: SCHOOL, contact: { contactPerson: "Sita Sharma", contactPhone: "9800000000" } })
    );
    expect(notifyFamilyEntry).toHaveBeenCalledWith(expect.objectContaining({ parent: expect.objectContaining({ _id: "parent-1" }) }));
    expect(releaseEventCapacityLock).toHaveBeenCalledWith(EVENT_ID, "lock");
  });

  it("tells nobody twice when the child is already on the list", async () => {
    openEvent();
    enterSchoolStudent.mockResolvedValue({ status: 200, data: { status: "APPROVED" }, joined: false });
    const res = await POST(request(), context());
    expect(res.status).toBe(200);
    expect((await res.json()).data.alreadyRegistered).toBe(true);
    expect(notifyFamilyEntry).not.toHaveBeenCalled();
  });

  it("passes on a refusal: wrong grade, full, or taken off by the school", async () => {
    openEvent();
    enterSchoolStudent.mockResolvedValue({ status: 403, message: "The school took this student off the list.", code: "REMOVED_BY_SCHOOL" });
    const res = await POST(request(), context());
    expect(res.status).toBe(403);
    expect((await res.json()).message).toMatch(/took this student off/);
  });

  it("refuses after the last day", async () => {
    openEvent({ registrationDeadline: new Date(Date.now() - 2 * DAY) });
    expect((await POST(request(), context())).status).toBe(400);
    expect(enterSchoolStudent).not.toHaveBeenCalled();
  });

  it("finds only the school's own events, or others the school joined", async () => {
    Event.findOne.mockReturnValue({ select: () => ({ lean: () => Promise.resolve(null) }) });
    expect((await POST(request(), context())).status).toBe(404);
    expect(Event.findOne.mock.calls[0][0]).toMatchObject({ eventScope: "SCHOOL", school: SCHOOL });

    joinedEventIds.mockResolvedValue([EVENT_ID]);
    await POST(request(), context());
    expect(Event.findOne.mock.calls[1][0]).not.toHaveProperty("school");
  });

  it("survives a double tap", async () => {
    openEvent();
    enterSchoolStudent.mockRejectedValue({ code: 11000 });
    const res = await POST(request(), context());
    expect(res.status).toBe(200);
    expect((await res.json()).data.alreadyRegistered).toBe(true);
  });
});

describe("a parent cancels", () => {
  it("takes the child off while joining is open", async () => {
    openEvent();
    expect((await DELETE(request("DELETE"), context())).status).toBe(200);
    expect(leaveSchoolEntry).toHaveBeenCalled();
    expect(notifyFamilyLeft).toHaveBeenCalled();
  });

  it("cannot once the event has started, nor for a team", async () => {
    openEvent({ eventWorkflowStatus: "ROUND_ACTIVE" });
    expect((await DELETE(request("DELETE"), context())).status).toBe(400);
    openEvent({ participationFormat: "TEAM" });
    expect((await DELETE(request("DELETE"), context())).status).toBe(400);
    expect(leaveSchoolEntry).not.toHaveBeenCalled();
  });
});
