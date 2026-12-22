import {
  canAcceptRegistrations,
  canReopenRegistration,
  getEventWorkflowStatus,
  getRegistrationCloseReason,
  getRegistrationLockMessage,
} from "@pravyo/core/eventWorkflow";

const now = new Date("2027-01-10T12:00:00");

function event(overrides = {}) {
  return {
    status: "APPROVED",
    lifecycleStatus: "ACTIVE",
    eventWorkflowStatus: "OPEN_FOR_REGISTRATION",
    date: new Date("2027-01-20T12:00:00"),
    registrationDeadline: null,
    registrationClosedAt: null,
    registrationClosedReason: "",
    ...overrides,
  };
}

describe("event registration lifecycle", () => {
  it("closes automatically after the event date when no deadline is set", () => {
    const record = event({ date: new Date("2027-01-09T12:00:00") });

    expect(getRegistrationCloseReason(record, now)).toBe("EVENT_DATE");
    expect(getEventWorkflowStatus(record, now)).toBe("REGISTRATION_CLOSED");
    expect(canAcceptRegistrations(record, now)).toBe(false);
    expect(getRegistrationLockMessage(record, "register", now)).toContain("Registration expired");
  });

  it("supports an early organizer close and a safe reopen", () => {
    const record = event({
      registrationClosedAt: new Date("2027-01-08T10:00:00"),
      registrationClosedReason: "ORGANIZER",
    });

    expect(getRegistrationCloseReason(record, now)).toBe("ORGANIZER");
    expect(canAcceptRegistrations(record)).toBe(false);
    expect(canReopenRegistration(record, now)).toBe(true);
  });

  it("does not reopen after the deadline or event date", () => {
    const record = event({
      date: new Date("2027-01-09T12:00:00"),
      registrationClosedAt: new Date("2027-01-08T10:00:00"),
      registrationClosedReason: "ORGANIZER",
    });

    expect(getRegistrationCloseReason(record, now)).toBe("EVENT_DATE");
    expect(canReopenRegistration(record, now)).toBe(false);
  });
});
