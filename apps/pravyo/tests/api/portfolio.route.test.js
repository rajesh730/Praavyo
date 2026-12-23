jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({
  __esModule: true,
  PORTFOLIO_KINDS: ["COURSE", "AWARD", "EXPERIENCE", "OTHER"],
  default: { find: jest.fn(), findOne: jest.fn(), exists: jest.fn(), countDocuments: jest.fn(), create: jest.fn() },
}));

import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { GET, POST } from "@/app/api/portfolio/route";
import { PATCH, DELETE } from "@/app/api/portfolio/[id]/route";

const STUDENT_ID = "507f1f77bcf86cd799439011";
const ENTRY_ID = "507f1f77bcf86cd799439022";
const chain = (value) => ({ select: () => chain(value), sort: () => chain(value), populate: () => chain(value), lean: async () => value });
const json = (body) => new Request("http://localhost/api/portfolio", { method: "POST", body: JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id: ENTRY_ID }) };

function storedEntry(fields) {
  const entry = {
    _id: ENTRY_ID,
    kind: "AWARD",
    title: "Fair",
    organisation: "",
    description: "",
    startDate: null,
    endDate: null,
    link: "",
    visibility: "PRIVATE",
    verification: { status: "VERIFIED", decidedByName: "Gita Rai" },
    ...fields,
    set(next) { Object.assign(this, next); },
    save: jest.fn(async () => {}),
    populate: jest.fn(async () => {}),
    toObject() { return { ...this }; },
  };
  return entry;
}

describe("portfolio for a student who left the school (lifelong mode)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerSession.mockResolvedValue({ user: { id: STUDENT_ID, role: "STUDENT", lifelong: true } });
    Student.findOne.mockReturnValue(chain({ _id: STUDENT_ID, name: "Sita" }));
  });

  it("finds the student with the own-records lookup, which accepts lifelong statuses", async () => {
    PortfolioEntry.find.mockReturnValue(chain([]));
    const response = await GET(new Request("http://localhost/api/portfolio"));
    expect(response.status).toBe(200);
    expect(Student.findOne.mock.calls[0][0].status).toEqual({ $in: ["ACTIVE", "ALUMNI", "GRADUATED", "TRANSFERRED_OUT", "INDEPENDENT"] });
    expect(PortfolioEntry.find).toHaveBeenCalledWith({ student: STUDENT_ID, isDeleted: { $ne: true } });
  });

  it("adds an entry as the student's own, starting self-added", async () => {
    PortfolioEntry.countDocuments.mockResolvedValue(3);
    PortfolioEntry.create.mockImplementation(async (doc) => ({ toObject: () => ({ _id: ENTRY_ID, ...doc }) }));
    const response = await POST(json({ kind: "COURSE", title: "Python basics", organisation: "Online" }));
    const body = await response.json();
    expect(response.status).toBe(201);
    expect(PortfolioEntry.create).toHaveBeenCalledWith(expect.objectContaining({ student: STUDENT_ID, ownerType: "STUDENT", title: "Python basics" }));
    expect(body.data.entry.trust).toBe("SELF_ADDED");
  });

  it("ignores a visibility sent with one entry: the whole portfolio is private or public", async () => {
    PortfolioEntry.countDocuments.mockResolvedValue(0);
    PortfolioEntry.create.mockImplementation(async (doc) => ({ toObject: () => ({ _id: ENTRY_ID, ...doc }) }));
    await POST(json({ kind: "EXPERIENCE", title: "Science teacher", visibility: "PUBLIC" }));
    expect(PortfolioEntry.create).toHaveBeenCalledWith(expect.objectContaining({ visibility: "PRIVATE" }));
  });

  it("refuses an entry past the limit", async () => {
    PortfolioEntry.countDocuments.mockResolvedValue(200);
    expect((await POST(json({ title: "One more" }))).status).toBe(400);
    expect(PortfolioEntry.create).not.toHaveBeenCalled();
  });

  it("clears a verification when vouched-for content changes", async () => {
    const entry = storedEntry();
    PortfolioEntry.findOne.mockResolvedValue(entry);
    const response = await PATCH(json({ kind: "AWARD", title: "Fair (1st place)" }), ctx);
    expect(response.status).toBe(200);
    expect(entry.verification).toEqual({ status: "NONE" });
    expect(PortfolioEntry.findOne).toHaveBeenCalledWith({ _id: ENTRY_ID, student: STUDENT_ID, isDeleted: { $ne: true } });
  });

  it("keeps a verification when nothing changed", async () => {
    const entry = storedEntry();
    PortfolioEntry.findOne.mockResolvedValue(entry);
    await PATCH(json({ kind: "AWARD", title: "Fair" }), ctx);
    expect(entry.verification.status).toBe("VERIFIED");
  });

  it("removes by marking, and 404s for someone else's entry", async () => {
    const entry = storedEntry();
    PortfolioEntry.findOne.mockResolvedValueOnce(entry).mockResolvedValueOnce(null);
    expect((await DELETE(new Request("http://localhost"), ctx)).status).toBe(200);
    expect(entry.isDeleted).toBe(true);
    expect((await DELETE(new Request("http://localhost"), ctx)).status).toBe(404);
  });
});

describe("portfolio for a teacher", () => {
  it("scopes to the teacher's own entries with no school needed", async () => {
    getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", schoolId: null, lifelong: true } });
    Teacher.findById.mockReturnValue(chain({ _id: "t1", name: "Gita" }));
    PortfolioEntry.find.mockReturnValue(chain([]));
    expect((await GET(new Request("http://localhost/api/portfolio"))).status).toBe(200);
    expect(PortfolioEntry.find).toHaveBeenCalledWith({ teacher: "t1", isDeleted: { $ne: true } });
  });

  it("is closed to parents and school admins", async () => {
    getServerSession.mockResolvedValue({ user: { id: "p1", role: "PARENT" } });
    expect((await GET(new Request("http://localhost/api/portfolio"))).status).toBe(403);
  });
});
