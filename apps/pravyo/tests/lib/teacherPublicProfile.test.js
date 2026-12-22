jest.mock("@/lib/infrastructure/apiResponse", () => {
  class APIError extends Error {
    constructor(message, status, code) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return { APIError };
});

import {
  cleanTeacherPublicProfileInput,
  requirePublicTeacherProfile,
  serializeTeacherPublicProfile,
  teacherPublicProfilePath,
} from "@/lib/portfolio/teacherPublicProfile";

describe("teacher public profile privacy", () => {
  it("defaults missing profiles to private", () => {
    expect(serializeTeacherPublicProfile({ _id: "t1" })).toMatchObject({ visibility: "PRIVATE", publicPath: "/teachers/t1" });
  });

  it("cleans public profile text and limits it to the allowed fields", () => {
    const result = cleanTeacherPublicProfileInput({ visibility: "public", headline: "  Science   teacher ", bio: "Short introduction" });
    expect(result.error).toBeUndefined();
    expect(result.value).toEqual({ visibility: "PUBLIC", headline: "Science teacher", bio: "Short introduction" });
  });

  it("rejects invalid visibility and private profiles", () => {
    expect(cleanTeacherPublicProfileInput({ visibility: "EVERYONE" }).error).toMatch(/private or public/);
    expect(() => requirePublicTeacherProfile({ _id: "t1", publicProfile: { visibility: "PRIVATE" } })).toThrow("Teacher profile not found");
  });

  it("builds a stable share path", () => {
    expect(teacherPublicProfilePath("507f1f77bcf86cd799439011")).toBe("/teachers/507f1f77bcf86cd799439011");
  });
});
