jest.mock("@/models/ParticipationRequest", () => ({ __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn(), updateMany: jest.fn(), create: jest.fn() } }));
jest.mock("@/models/EventSchoolInvitation", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/schools/schoolAudience", () => ({ findAudienceSchoolIds: jest.fn() }));
jest.mock("@/lib/events/competitionFlow", () => ({
  ...jest.requireActual("@/lib/events/competitionFlow"),
  removeStudentsFromCompetition: jest.fn(),
  syncApprovedRequestsToRoundOne: jest.fn(),
}));
jest.mock("@/lib/events/independentEntry", () => ({ studentsEnteredAlone: jest.fn().mockResolvedValue(new Set()) }));

import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import ParticipationRequest from "@/models/ParticipationRequest";
import { findAudienceSchoolIds } from "@/lib/schools/schoolAudience";
import { isUnmarkedRoundEntry } from "@/lib/events/competitionFlow";
import { finalStatusFor } from "@/lib/events/eventResults";
import { cleanEventTime, whenLine, whenOrWhereChanged } from "@/lib/events/eventWhen";
import { audienceChangeProblem, isForSomeSchools } from "@/lib/events/platformAudience";
import { enterSchoolStudent } from "@/lib/events/schoolEntry";
import { getEventNextActionLabel } from "@pravyo/core/eventWorkflow";

const DAY = 86400000;

describe("who gets which certificate", () => {
  const final = { roundNumber: 3 };
  it("gives a place only from the last round", () => {
    expect(finalStatusFor({ highestRoundReached: 3, finalStatus: "WINNER" }, final)).toBe("WINNER");
    expect(finalStatusFor({ highestRoundReached: 2, finalStatus: "FINALIST", statusByRound: { 2: "NOT_SELECTED" } }, final)).toBe("PARTICIPANT");
  });
  it("knows a student nobody marked from one marked as absent", () => {
    expect(isUnmarkedRoundEntry({ status: "NOT_ATTEMPTED" })).toBe(true);
    expect(isUnmarkedRoundEntry({ status: "NOT_ATTEMPTED", updatedBy: "teacher" })).toBe(false);
  });
});

describe("a student entered by a parent or by themselves", () => {
  const event = { _id: "e1", participationFormat: "INDIVIDUAL", eligibleGrades: ["Grade 4"], save: jest.fn() };
  it("must be in an eligible grade and not in a team event", async () => {
    expect((await enterSchoolStudent({ event, student: { _id: "s1", grade: "Grade 8" }, schoolId: "a" })).status).toBe(403);
    expect(
      (await enterSchoolStudent({ event: { ...event, participationFormat: "TEAM" }, student: { _id: "s1", grade: "Grade 4" }, schoolId: "a" })).status
    ).toBe(400);
  });
  it("cannot come back after the school took them off", async () => {
    const row = { status: "REJECTED" };
    ParticipationRequest.findOne.mockReturnValue(Object.assign(Promise.resolve(row), { select: () => Promise.resolve(row), lean: () => Promise.resolve(row) }));
    const result = await enterSchoolStudent({ event, student: { _id: "s1", grade: "Grade 4" }, schoolId: "a" });
    expect(result.code).toBe("REMOVED_BY_SCHOOL");
  });
});

describe("date, time and place", () => {
  it("cleans and words them", () => {
    expect(cleanEventTime("9:05")).toBe("09:05");
    expect(cleanEventTime("25:00")).toBe("");
    expect(whenLine({ startTime: "14:30", location: " School  ground " })).toBe(", 2:30 PM, School ground");
    expect(whenLine({})).toBe("");
  });
  it("sees a move, not a re-save", () => {
    const plan = { date: "2027-01-05", startTime: "10:00", location: "Hall" };
    expect(whenOrWhereChanged(plan, { ...plan, date: new Date("2027-01-05") })).toBe(false);
    expect(whenOrWhereChanged(plan, { ...plan, date: "2027-01-06" })).toBe(true);
    expect(whenOrWhereChanged(plan, { ...plan, location: "Ground" })).toBe(true);
  });
});

describe("which schools a Praavyo event reaches", () => {
  const chosen = { reachType: "DISTRICT", district: "Kaski" };
  it("is hidden from other schools once some are chosen", () => {
    expect(isForSomeSchools({ ownerType: "PLATFORM" })).toBe(false);
    expect(isForSomeSchools({ ownerType: "PLATFORM", targeting: chosen })).toBe(true);
    expect(isForSomeSchools({ ownerType: "ORGANIZER" })).toBe(true);
  });
  it("never leaves out a school that joined, and needs at least one school", async () => {
    EventSchoolInvitation.find.mockReturnValue({ distinct: () => Promise.resolve(["a", "b"]) });
    findAudienceSchoolIds.mockResolvedValue(["a"]);
    expect(await audienceChangeProblem({ _id: "e1" }, chosen)).toMatch(/^1 school that has/);
    findAudienceSchoolIds.mockResolvedValue(["a", "b"]);
    expect(await audienceChangeProblem({ _id: "e1" }, chosen)).toBe("");
    findAudienceSchoolIds.mockResolvedValue([]);
    expect(await audienceChangeProblem({ _id: "e1" }, chosen)).toMatch(/No active school/);
  });
});

describe("what comes next", () => {
  const event = { status: "APPROVED", lifecycleStatus: "ACTIVE", eventWorkflowStatus: "OPEN_FOR_REGISTRATION" };
  it("says nothing once results are out, and asks to close an old event", () => {
    expect(getEventNextActionLabel({ ...event, eventWorkflowStatus: "ROUND_ACTIVE", resultsPublished: true })).toBe("");
    expect(getEventNextActionLabel({ ...event, date: new Date(Date.now() - 3 * DAY) })).toMatch(/Publish the results/);
    expect(getEventNextActionLabel({ ...event, date: new Date(Date.now() + 3 * DAY) })).toBe("Review registrations");
  });
});
