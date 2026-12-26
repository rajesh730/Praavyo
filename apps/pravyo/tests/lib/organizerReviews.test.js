// The approval gate: nothing an organisation offers reaches a school before
// the Super Admin approves it, and each offer is decided exactly once.
function mockModel() {
  return ({ __esModule: true, default: { findOne: jest.fn(), findOneAndUpdate: jest.fn(), findById: jest.fn(), exists: jest.fn(), countDocuments: jest.fn() } });
}
jest.mock("@/models/Event", () => mockModel());
jest.mock("@/models/Training", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/Student", () => ({}));
jest.mock("@pravyo/db/models/TalentOpportunity", () => mockModel());
jest.mock("@pravyo/db/models/TalentDiscoveryRequest", () => mockModel());
jest.mock("@pravyo/db/models/StudentTalentProfile", () => mockModel());
jest.mock("@pravyo/db/platformTracking", () => ({ actorFrom: (session) => session.user, recordActivity: jest.fn() }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (task) => task() }));
jest.mock("@/lib/events/eventRealtime", () => ({ publishEventRealtimeUpdate: jest.fn() }));
jest.mock("@/lib/events/eventInvitations", () => ({ syncEventSchoolInvitations: jest.fn() }));
jest.mock("@/lib/notifications/organizerNotifications", () => ({ notifyAdminsOfOffer: jest.fn(), notifyOrganizerOfDecision: jest.fn() }));
jest.mock("@/lib/notifications/talentDiscoveryNotifications", () => ({ notifyTalentSchoolOfRequest: jest.fn(), notifyTalentStudentOfRequest: jest.fn() }));
jest.mock("@/lib/notifications/trainingNotifications", () => ({ announceTraining: jest.fn() }));
jest.mock("@/lib/talent/talentOpportunities", () => ({ notifyTalentOpportunityPublished: jest.fn() }));
jest.mock("@/lib/talent/talentDiscovery", () => ({ isTalentProfileDiscoverable: () => true }));

import Event from "@/models/Event";
import Training from "@/models/Training";
import User from "@/models/User";
import { syncEventSchoolInvitations } from "@/lib/events/eventInvitations";
import { notifyOrganizerOfDecision } from "@/lib/notifications/organizerNotifications";
import { announceTraining } from "@/lib/notifications/trainingNotifications";
import { assertActiveOrganizer, decideReview } from "@/lib/talent/organizerReviews";

const ID = "507f1f77bcf86cd799439011";
const session = { user: { id: "admin", role: "SUPER_ADMIN" } };
const later = new Date(Date.now() + 30 * 864e5);
const row = { _id: ID, title: "Canva", organizer: "org", ownerId: "org", status: "PENDING", date: later, updatedAt: new Date(1) };
const waiting = (Model, value = row) => {
  Model.findOne.mockReturnValue({ lean: async () => value });
  Model.findOneAndUpdate.mockImplementation(async (filter, { $set }) => ({ ...value, ...$set, populate: jest.fn() }));
};
const decide = (extra) => decideReview({ kind: "TRAINING", id: ID, decision: "APPROVE", session, ...extra });

beforeEach(() => {
  jest.clearAllMocks();
  waiting(Training);
  waiting(Event);
  User.exists.mockResolvedValue({ _id: "org" });
});

describe("organisation offers", () => {
  it("tells schools about a training only when it is approved", async () => {
    await decide();
    expect(Training.findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({ status: "PUBLISHED", reviewedBy: "admin" });
    expect(announceTraining).toHaveBeenCalledTimes(1);
    expect(notifyOrganizerOfDecision).toHaveBeenCalledWith(expect.objectContaining({ approved: true, organizerId: "org" }));
  });

  it("invites schools to an approved event", async () => {
    await decide({ kind: "EVENT" });
    expect(Event.findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({ status: "APPROVED", visibility: "PUBLIC" });
    expect(syncEventSchoolInvitations).toHaveBeenCalledTimes(1);
  });

  it("needs a reason to reject, passes it on and tells no school", async () => {
    await expect(decide({ decision: "REJECT", reason: " " })).rejects.toMatchObject({ status: 400 });
    expect(Training.findOneAndUpdate).not.toHaveBeenCalled();
    await decide({ decision: "REJECT", reason: "Add the duration" });
    expect(notifyOrganizerOfDecision).toHaveBeenCalledWith(expect.objectContaining({ approved: false, reason: "Add the duration" }));
    expect(announceTraining).not.toHaveBeenCalled();
  });

  it("cannot be decided twice", async () => {
    waiting(Training, null);
    await expect(decide()).rejects.toMatchObject({ status: 409 });
    expect(announceTraining).not.toHaveBeenCalled();
  });

  it("must be looked at again when it changed meanwhile", async () => {
    Training.findOneAndUpdate.mockResolvedValue(null);
    await expect(decide()).rejects.toMatchObject({ status: 409 });
    expect(Training.findOneAndUpdate.mock.calls[0][0]).toMatchObject({ updatedAt: row.updatedAt, status: "PENDING" });
    expect(announceTraining).not.toHaveBeenCalled();
  });

  it("is not approved after its deadline or for a closed account", async () => {
    waiting(Training, { ...row, registrationDeadline: new Date(1) });
    await expect(decide()).rejects.toMatchObject({ status: 409 });
    waiting(Training);
    User.exists.mockResolvedValue(null);
    await expect(decide()).rejects.toMatchObject({ status: 409 });
    expect(Training.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("may be sent only by an active organisation", () => {
    expect(() => assertActiveOrganizer({ user: { status: "PENDING" } })).toThrow();
    expect(() => assertActiveOrganizer({ user: { status: "APPROVED" } })).not.toThrow();
  });
});
