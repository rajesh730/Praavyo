jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn(), countDocuments: jest.fn() } }));
jest.mock("@/models/StudentTie", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn(), findOneAndUpdate: jest.fn(), updateOne: jest.fn(), countDocuments: jest.fn(async () => 0) } }));
jest.mock("@/models/Feedback", () => ({ __esModule: true, default: { exists: jest.fn(async () => null), create: jest.fn(async () => ({ _id: "f" })) } }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { findOne: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@/lib/portfolio/portfolioVerification", () => ({ tellStudent: jest.fn() }));
jest.mock("@/lib/notifications/adminNotifications", () => ({ notifyAdminsOfReportedStudent: jest.fn() }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (work) => work() }));

import { changeFollow, circleAlone, followList, followNumbers } from "@/lib/chat/follows";
import { notifyAdminsOfReportedStudent } from "@/lib/notifications/adminNotifications";
import { tellStudent } from "@/lib/portfolio/portfolioVerification";
import Student from "@/models/Student";
import StudentTie from "@/models/StudentTie";
import UserNotification from "@/models/UserNotification";

const [ME, YOU, THIRD] = ["a", "b", "c"].map((one) => one.repeat(24));
const session = { user: { id: ME, role: "STUDENT", independent: true } };
const student = (_id, name, more = {}) => ({ _id, name, grade: "Grade 9", status: "INDEPENDENT", publicProfile: { visibility: "PRAAVYO" }, ...more });
const chain = (value) => { const it = { lean: async () => value }; for (const step of ["select", "sort", "limit"]) it[step] = () => it; return it; };
const tie = (more) => ({ key: "k", people: [ME, YOU], follows: [], answered: [], blocked: [], ...more });
const stand = ({ me = {}, you = {}, before = null, after = before }) => {
  Student.findOne.mockReturnValueOnce(chain(student(ME, "Asmi Rai", me))).mockReturnValue(chain(you && student(YOU, "Maya Lama", you)));
  StudentTie.findOne.mockReturnValue(chain(before));
  StudentTie.findOneAndUpdate.mockReturnValue(chain(after));
};
const act = (action) => changeFollow(session, { person: YOU, action });
beforeEach(() => {
  jest.resetAllMocks();
  StudentTie.countDocuments.mockResolvedValue(0);
  UserNotification.findOne.mockReturnValue(chain(null));
});

describe("following", () => {
  it("counts at once, in any grade, and tells the other one", async () => {
    stand({ you: { grade: "Bachelor - 1st year" }, after: tie({ follows: [ME] }) });
    expect(await act("FOLLOW")).toBe("FOLLOWING");
    expect(tellStudent.mock.calls[0][1]).toMatchObject({ title: "Asmi followed you", href: "/student/connections" });
  });

  it("adds to the unread alert of the same day instead of ringing again", async () => {
    stand({ after: tie({ follows: [ME] }) });
    UserNotification.findOne.mockReturnValue(chain({ _id: "n" }));
    StudentTie.find.mockReturnValue(chain([tie({ follows: [ME] }), { ...tie(), people: [YOU, THIRD], follows: [THIRD] }]));
    Student.countDocuments.mockResolvedValue(2);
    await act("FOLLOW");
    expect(tellStudent).not.toHaveBeenCalled();
    expect(UserNotification.updateOne.mock.calls[0][1].$set.title).toBe("Asmi and 1 other followed you");
  });

  it("back connects, is told once, and promises messages only on one level", async () => {
    const before = tie({ follows: [YOU] });
    stand({ you: { grade: "Grade 7" }, before, after: tie({ follows: [YOU, ME] }) });
    expect(await act("FOLLOW")).toBe("CONNECTED");
    expect(tellStudent.mock.calls[0][1].message).toBe("You are connected now.");
    stand({ before, after: tie({ follows: [YOU, ME], connectedAt: new Date() }) });
    await act("FOLLOW");
    expect(tellStudent).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a closed profile", { you: { publicProfile: { visibility: "PRIVATE" } } }, "You cannot follow"],
    ["someone who blocked me", { before: tie({ blocked: [YOU] }) }, "You cannot follow"],
    ["someone I blocked", { before: tie({ blocked: [ME] }) }, "Unblock them first"],
    ["anyone while my own profile is closed", { me: { publicProfile: { visibility: "PRIVATE" } } }, "Open your own profile"],
  ])("is refused for %s", async (_, given, message) => {
    stand(given);
    await expect(act("FOLLOW")).rejects.toThrow(message);
    expect(StudentTie.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("is refused for a student of a school", async () => {
    Student.findOne.mockReturnValue(chain(null));
    await expect(act("FOLLOW")).rejects.toThrow("without a school");
  });
});

it("Not now keeps the follower; Remove takes only their follow away", async () => {
  const before = tie({ follows: [YOU] });
  stand({ before });
  await act("NOT_NOW");
  expect(StudentTie.findOneAndUpdate.mock.calls[0][1]).toEqual({ $addToSet: { answered: ME } });
  stand({ before });
  await act("REMOVE");
  expect(StudentTie.findOneAndUpdate.mock.calls[1][1].$pull).toEqual({ follows: YOU });
  expect(tellStudent).not.toHaveBeenCalled();
});

it("whoever is blocked cannot undo it", async () => {
  stand({ before: tie({ blocked: [YOU] }) });
  expect(await act("UNBLOCK")).toBe("NONE");
  expect(StudentTie.findOneAndUpdate).not.toHaveBeenCalled();
});

it("a report blocks, and reaches Praavyo", async () => {
  const Feedback = require("@/models/Feedback").default;
  Feedback.create.mockResolvedValue({ _id: "f" });
  stand({ before: tie({ follows: [ME, YOU] }) });
  expect(await act("REPORT")).toBe("BLOCKED");
  expect(Feedback.create.mock.calls[0][0]).toMatchObject({ recipient: "PLATFORM", aboutStudent: YOU });
  expect(StudentTie.updateOne.mock.calls[0][1]).toMatchObject({ $set: { follows: [] } });
  expect(tellStudent).not.toHaveBeenCalled();
});

it("opens messages only for connected students on one level", async () => {
  StudentTie.find.mockReturnValue(chain([tie({ follows: [ME, YOU] }), { ...tie({ follows: [ME, THIRD] }), people: [ME, THIRD] }]));
  Student.find.mockReturnValue(chain([student(YOU, "Maya"), student(THIRD, "Nabin", { grade: "Bachelor - 1st year" })]));
  expect([...(await circleAlone(student(ME, "Asmi"))).mates.keys()]).toEqual([YOU]);
});

it("counts a closed profile, but never names it", async () => {
  StudentTie.find.mockReturnValue(chain([tie({ follows: [YOU] }), { ...tie({ follows: [THIRD] }), people: [ME, THIRD] }]));
  Student.find.mockReturnValue(chain([student(YOU, "Maya"), student(THIRD, "Nabin", { publicProfile: { visibility: "PRIVATE" } })]));
  const list = await followList({ user: { role: "TEACHER" } }, student(ME, "Asmi"), "followers");
  expect(list.numbers).toEqual({ followers: 2, following: 0 });
  expect(list.people.map(({ name, state }) => [name, state])).toEqual([["Maya", ""]]);
  expect(await followNumbers({ _id: ME, status: "ACTIVE" })).toBe(null);
});
