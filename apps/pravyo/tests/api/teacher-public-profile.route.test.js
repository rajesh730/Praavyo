jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn(), updateOne: jest.fn() } }));

import { getServerSession } from "next-auth";
import Teacher from "@/models/Teacher";
import { GET, PATCH } from "@/app/api/teacher/public-profile/route";

const chain = (value) => ({ select: () => chain(value), lean: async () => value });
const request = (body) => new Request("http://localhost/api/teacher/public-profile", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

describe("teacher public profile route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER" } });
    Teacher.findById.mockReturnValue(chain({ _id: "t1", publicProfile: { visibility: "PRIVATE" } }));
    Teacher.updateOne.mockResolvedValue({ acknowledged: true });
  });

  it("returns the teacher's own private settings without exposing account data", async () => {
    const response = await GET(new Request("http://localhost/api/teacher/public-profile"));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.data.publicProfile).toEqual(expect.objectContaining({ visibility: "PRIVATE", publicPath: "/teachers/t1" }));
    expect(JSON.stringify(body)).not.toContain("email");
  });

  it("lets only the teacher publish their own profile", async () => {
    const response = await PATCH(request({ visibility: "PUBLIC", headline: "Science teacher", bio: "Hands-on learning" }));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(Teacher.updateOne).toHaveBeenCalledWith(
      { _id: "t1" },
      expect.objectContaining({ $set: expect.objectContaining({ "publicProfile.visibility": "PUBLIC", "publicProfile.headline": "Science teacher" }) }),
      { runValidators: true },
    );
    expect(body.data.publicProfile.visibility).toBe("PUBLIC");
  });

  it("rejects invalid visibility and non-teachers", async () => {
    expect((await PATCH(request({ visibility: "EVERYONE" }))).status).toBe(400);
    getServerSession.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
    expect((await PATCH(request({ visibility: "PUBLIC" }))).status).toBe(403);
    expect(Teacher.updateOne).not.toHaveBeenCalled();
  });
});
