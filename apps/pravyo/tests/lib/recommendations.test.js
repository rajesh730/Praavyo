// Who may ask, who may answer, and that the words wait for the student's yes.
const mockChain = (value) => { const q = { select: () => q, populate: () => q, sort: () => q, limit: () => q, lean: async () => value }; return q; };
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@pravyo/db/models/TeacherMembership", () => ({ __esModule: true, default: { distinct: jest.fn(), findOne: jest.fn() } }));
jest.mock("@pravyo/db/models/Recommendation", () => ({ __esModule: true, default: { exists: jest.fn(), countDocuments: jest.fn(), create: jest.fn(), findOne: jest.fn(), updateOne: jest.fn(), find: jest.fn() } }));
jest.mock("@/lib/notifications/teacherNotifications", () => ({ notifyTeachers: jest.fn() }));
jest.mock("@/lib/portfolio/portfolioVerification", () => ({ schoolsOfStudent: (student) => student.schools, teacherCanVerifyAt: jest.fn(), tellStudent: jest.fn() }));

import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import Recommendation from "@pravyo/db/models/Recommendation";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { teacherCanVerifyAt, tellStudent } from "@/lib/portfolio/portfolioVerification";
import { answerRecommendation, askForRecommendation, decideRecommendation, recommendationsToWrite } from "@/lib/portfolio/recommendations";

const [S, T, A, B, R] = ["1", "2", "3", "4", "5"].map((n) => n.repeat(24));
const student = { _id: S, name: "Sita", schools: [A] };
const words = "She writes stories the whole class asks to hear again.";

beforeEach(() => {
  jest.clearAllMocks();
  teacherCanVerifyAt.mockResolvedValue(true);
  Recommendation.exists.mockResolvedValue(null);
  Recommendation.countDocuments.mockResolvedValue(0);
  Recommendation.create.mockResolvedValue({ _id: R });
  Recommendation.updateOne.mockResolvedValue({ matchedCount: 1 });
  Recommendation.findOne.mockReturnValue(mockChain({ _id: R, student: S, teacher: T, school: A, status: "ASKED" }));
  Teacher.findById.mockReturnValue(mockChain({ name: "Maya Gurung" }));
  User.findById.mockReturnValue(mockChain({ schoolName: "Green School" }));
  Student.findById.mockReturnValue(mockChain({ _id: S, school: A }));
  TeacherMembership.findOne.mockReturnValue(mockChain({ designation: "Class teacher" }));
});

it("asks a teacher of the student's own school, and rings them", async () => {
  await askForRecommendation(student, { teacherId: T, schoolId: A, about: "My stories" });
  expect(Recommendation.create).toHaveBeenCalledWith(expect.objectContaining({ student: S, teacher: T, school: A, about: "My stories" }));
  expect(notifyTeachers).toHaveBeenCalledWith(expect.objectContaining({ teacherIds: [T], school: A }));
});

it("refuses another school, a teacher who left, a second request and a pile of requests", async () => {
  await expect(askForRecommendation(student, { teacherId: T, schoolId: B })).rejects.toMatchObject({ status: 403 });
  teacherCanVerifyAt.mockResolvedValueOnce(false);
  await expect(askForRecommendation(student, { teacherId: T, schoolId: A })).rejects.toMatchObject({ status: 403 });
  Recommendation.exists.mockResolvedValueOnce({ _id: R });
  await expect(askForRecommendation(student, { teacherId: T, schoolId: A })).rejects.toMatchObject({ status: 409 });
  Recommendation.countDocuments.mockResolvedValueOnce(5);
  await expect(askForRecommendation(student, { teacherId: T, schoolId: A })).rejects.toMatchObject({ status: 409 });
  expect(Recommendation.create).not.toHaveBeenCalled();
});

it("keeps what the teacher wrote for the student to decide", async () => {
  await answerRecommendation(T, R, { text: words });
  expect(Recommendation.findOne).toHaveBeenCalledWith({ _id: R, teacher: T, status: "ASKED" });
  expect(Recommendation.updateOne.mock.calls[0][1].$set).toMatchObject({ status: "WRITTEN", text: words, teacherName: "Maya Gurung", teacherRole: "Class teacher" });
  expect(tellStudent).toHaveBeenCalled();
});

it("takes no answer that is too short, or from a teacher who left the school", async () => {
  await expect(answerRecommendation(T, R, { text: "Good" })).rejects.toMatchObject({ status: 400 });
  teacherCanVerifyAt.mockResolvedValueOnce(false);
  await expect(answerRecommendation(T, R, { text: words })).rejects.toMatchObject({ status: 403 });
  expect(Recommendation.updateOne).not.toHaveBeenCalled();
});

it("lets only the student show it, and never something not written yet", async () => {
  await decideRecommendation(S, R, "SHOW");
  const [filter, change] = Recommendation.updateOne.mock.calls[0];
  expect(filter).toMatchObject({ _id: R, student: S });
  expect(filter.status.$in).not.toContain("ASKED");
  expect(change).toEqual({ $set: { status: "SHOWN" } });
  Recommendation.updateOne.mockResolvedValueOnce({ matchedCount: 0 });
  await expect(decideRecommendation(S, R, "SHOW")).rejects.toMatchObject({ status: 404 });
  await expect(decideRecommendation(S, R, "EDIT")).rejects.toMatchObject({ status: 400 });
});

it("lists nothing for a teacher without a school", async () => {
  TeacherMembership.distinct.mockResolvedValue([]);
  expect(await recommendationsToWrite(T)).toEqual([]);
});
