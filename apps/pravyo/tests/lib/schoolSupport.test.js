jest.mock("@/models/User", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Feedback", () => ({ __esModule: true, default: { find: jest.fn(), aggregate: jest.fn() } }));
jest.mock("@/models/SchoolSupportCase", () => ({ __esModule: true, default: { create: jest.fn(), findOneAndUpdate: jest.fn(), aggregate: jest.fn() } }));
jest.mock("@pravyo/db/models/SignInEvent", () => ({ __esModule: true, default: { aggregate: jest.fn() } }));
jest.mock("@pravyo/db/models/SiteVisit", () => ({ __esModule: true, default: { aggregate: jest.fn() } }));
import User from "@/models/User";
import Support from "@/models/SchoolSupportCase";
import Feedback from "@/models/Feedback";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import SiteVisit from "@pravyo/db/models/SiteVisit";
import { createSupportCase, updateSupportCase, schoolSupportSummary } from "@/lib/admin/schoolSupport";
const school = "65f0c0ffee0000000000aaaa";
const other = "65f0c0ffee0000000000bbbb";
const input = { title: "Cannot sign in", status: "OPEN", notes: "Call the school", owner: "Asha", followUp: "2027-01-10" };
beforeEach(() => { User.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ _id: school }) }) }); });
test("only accepts a known school and validated details", async () => {
  User.findOne.mockReturnValueOnce({ select: () => ({ lean: async () => null }) });
  await expect(createSupportCase(school, input, other)).rejects.toMatchObject({ status: 404 });
  await expect(createSupportCase(school, { ...input, status: "HIDDEN" }, other)).rejects.toMatchObject({ status: 400 });
  await expect(createSupportCase(school, { ...input, followUp: "2027-02-30" }, other)).rejects.toMatchObject({ status: 400 });
  expect(Support.create).not.toHaveBeenCalled();
});
test("saves only validated fields and records the actor", async () => {
  Support.create.mockResolvedValue({});
  await createSupportCase(school, { ...input, school: other, updatedBy: other }, school);
  expect(Support.create).toHaveBeenCalledWith(expect.objectContaining({ ...input, school, updatedBy: school }));
});
test("an update requires matching school and revision", async () => {
  Support.findOneAndUpdate.mockReturnValue({ lean: async () => null });
  await expect(updateSupportCase(school, other, { ...input, revision: 2 }, school)).rejects.toMatchObject({ status: 409 });
  expect(Support.findOneAndUpdate).toHaveBeenCalledWith(expect.objectContaining({ school, revision: 2 }), expect.anything(), expect.anything());
});
test("groups signals by school without mixing them", async () => {
  SignInEvent.aggregate.mockResolvedValue([{ _id: school, failed: 1 }]);
  SiteVisit.aggregate.mockResolvedValue([{ _id: other, lastActivity: "2027-01-01" }]);
  Support.aggregate.mockResolvedValue([{ _id: school, count: 2 }]);
  Feedback.aggregate.mockResolvedValue([]);
  const result = await schoolSupportSummary(new Date("2027-01-01"));
  expect(result[school].cases.count).toBe(2);
  expect(result[school].visits).toBeUndefined();
  expect(result[other].visits.lastActivity).toBe("2027-01-01");
});
test("only counts feedback sent by schools to Praavyo", async () => {
  for (const model of [SignInEvent, SiteVisit, Support, Feedback]) model.aggregate.mockResolvedValue([]);
  await schoolSupportSummary(new Date("2027-01-01"));
  expect(Feedback.aggregate.mock.calls[0][0][0].$match).toMatchObject({ recipient: { $ne: "SCHOOL" }, submitterRole: "SCHOOL_ADMIN", status: "NEW" });
});
