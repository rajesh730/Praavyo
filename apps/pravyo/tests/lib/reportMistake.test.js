const mockLean = (value) => ({ select: () => mockLean(value), sort: () => mockLean(value), limit: () => mockLean(value), lean: async () => value });
jest.mock("@/lib/infrastructure/routeHandler", () => ({
  defineRoute: (_options, handler) => async (body) => {
    try { return await handler({ request: { json: async () => body }, session: { user: { id: "s1", role: "STUDENT" } } }); } catch (error) { return { status: error.statusCode || error.status, message: error.message }; }
  },
}));
jest.mock("@/lib/infrastructure/apiResponse", () => ({
  APIError: class extends Error { constructor(message, status) { super(message); this.status = status; } },
  successResponse: (status, message, data) => ({ status, message, data }),
}));
jest.mock("@/lib/exams/casPublished", () => ({ findPublishedReports: jest.fn() }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/students/studentIdentity", () => ({ buildOwnRecordsLookupForSession: () => ({ _id: "s1" }) }));
jest.mock("@/lib/portfolio/portfolioCertificates", () => ({ listOwnCertificates: jest.fn() }));
jest.mock("@/models/Achievement", () => ({ findById: jest.fn() }));
jest.mock("@/models/Feedback", () => ({ create: jest.fn(async () => ({ _id: "f1" })), exists: jest.fn(async () => null), find: jest.fn() }));
jest.mock("@/models/Student", () => ({ findOne: () => mockLean({ _id: "s1", name: "Sita", grade: "Grade 8", school: "newSchool" }) }));
jest.mock("@/models/User", () => ({ findById: (id) => mockLean({ _id: id, schoolName: `School ${id}` }) }));

const Achievement = require("@/models/Achievement");
const Feedback = require("@/models/Feedback");
const { findPublishedReports } = require("@/lib/exams/casPublished");
const { listOwnCertificates } = require("@/lib/portfolio/portfolioCertificates");
const { POST } = require("@/app/api/student/mistakes/route");

const ID = "64b000000000000000000001";
beforeEach(() => { jest.clearAllMocks(); findPublishedReports.mockResolvedValue([]); listOwnCertificates.mockResolvedValue([]); });

describe("report a mistake", () => {
  it("goes to the school that issued the certificate, also an earlier school", async () => {
    listOwnCertificates.mockResolvedValue([{ id: ID, title: "Drawing Competition", issuer: "SCHOOL" }]);
    Achievement.findById.mockReturnValue(mockLean({ school: "oldSchool" }));
    expect((await POST({ kind: "CERTIFICATE", id: ID, message: "I was first, not second" })).status).toBe(201);
    expect(Feedback.create.mock.calls[0][0]).toMatchObject({ recipient: "SCHOOL", school: "oldSchool", type: "MISTAKE", title: "Drawing Competition", about: { kind: "CERTIFICATE", record: ID } });
  });
  it("goes to Praavyo when no school issued it", async () => {
    listOwnCertificates.mockResolvedValue([{ id: ID, title: "Essay", issuer: "PRAAVYO" }]);
    Achievement.findById.mockReturnValue(mockLean({ school: "newSchool" }));
    await POST({ kind: "CERTIFICATE", id: ID, message: "My name is wrong" });
    expect(Feedback.create.mock.calls[0][0]).toMatchObject({ recipient: "PLATFORM", school: null });
  });
  it("goes to the school that published the result", async () => {
    findPublishedReports.mockResolvedValue([{ school: "oldSchool", snapshot: { examTitle: "First Term" } }]);
    await POST({ kind: "RESULT", id: ID, message: "My roll number is wrong" });
    expect(Feedback.create.mock.calls[0][0]).toMatchObject({ recipient: "SCHOOL", school: "oldSchool", title: "First Term" });
  });
  it("refuses a record of someone else, an empty message and a second report", async () => {
    expect((await POST({ kind: "CERTIFICATE", id: ID, message: "This is wrong" })).status).toBe(404);
    expect((await POST({ kind: "CERTIFICATE", id: ID, message: "no" })).status).toBe(400);
    listOwnCertificates.mockResolvedValue([{ id: ID, title: "Essay", issuer: "PRAAVYO" }]);
    Achievement.findById.mockReturnValue(mockLean({}));
    Feedback.exists.mockResolvedValueOnce({ _id: "f0" });
    expect((await POST({ kind: "CERTIFICATE", id: ID, message: "This is wrong" })).status).toBe(409);
    expect(Feedback.create).not.toHaveBeenCalled();
  });
});
