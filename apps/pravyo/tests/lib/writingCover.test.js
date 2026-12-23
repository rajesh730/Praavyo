jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: { findOne: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@/lib/media/mediaCleanup", () => ({ deleteMediaAssets: jest.fn() }));
import MediaAsset from "@/models/MediaAsset";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { cleanupRemovedWritingMedia, resolveWritingCover } from "@/lib/writing/writingMedia";

const A = "65f0c0ffee0000000000aaaa";
const B = "65f0c0ffee0000000000bbbb";
const found = (value) => MediaAsset.findOne.mockReturnValue({ lean: async () => value });
beforeEach(() => jest.clearAllMocks());

it("a writing keeps a cover and no other photo", () => {
  expect(SchoolMagazineArticle.schema.path("images")).toBeUndefined();
  const writing = new SchoolMagazineArticle({ title: "x", content: "y", images: [{ url: "/a" }], coverImage: { asset: A, url: "/c" } });
  expect(writing.toObject()).not.toHaveProperty("images");
  expect(writing.coverImage.url).toBe("/c");
});

it("accepts only the student's own upload", async () => {
  found({ _id: A });
  await expect(resolveWritingCover({ coverImage: { asset: A }, studentId: "s1", schoolId: "sch", writingId: "w1" })).resolves.toMatchObject({ asset: A, url: `/api/media/r2/${A}` });
  expect(MediaAsset.findOne.mock.calls[0][0]).toMatchObject({ _id: A, ownerStudent: "s1", school: "sch", purpose: "WRITING_IMAGE" });
  expect(MediaAsset.updateOne).toHaveBeenCalledWith({ _id: A, ownerStudent: "s1" }, { $set: { writing: "w1" } });
  found(null);
  await expect(resolveWritingCover({ coverImage: { asset: A }, studentId: "s2" })).rejects.toThrow("does not belong");
  await expect(resolveWritingCover({ coverImage: { asset: "bad" }, studentId: "s2" })).rejects.toThrow("invalid");
  await expect(resolveWritingCover({ coverImage: null })).resolves.toBeNull();
});

it("deletes a cover only when it was replaced or removed", async () => {
  await cleanupRemovedWritingMedia({ previousCover: { asset: A }, nextCover: { asset: A } });
  await cleanupRemovedWritingMedia({ previousCover: null, nextCover: { asset: A } });
  expect(deleteMediaAssets).not.toHaveBeenCalled();
  await cleanupRemovedWritingMedia({ previousCover: { asset: A }, nextCover: { asset: B }, studentId: "s1", writingId: "w1" });
  expect(deleteMediaAssets).toHaveBeenCalledWith(expect.objectContaining({ _id: { $in: [A] }, ownerStudent: "s1" }));
});
