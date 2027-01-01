function mockModel(extra) { return { __esModule: true, default: extra }; }
jest.mock("@/models/Student", () => mockModel({ findOne: jest.fn(), exists: jest.fn(), updateOne: jest.fn(), findOneAndUpdate: jest.fn() }));
jest.mock("@/lib/points/studentPoints", () => ({ studentPoints: jest.fn(async () => ({ total: 100 })) }));
jest.mock("@/models/MediaAsset", () => mockModel({ exists: jest.fn() }));
jest.mock("@/models/ParentStudentLink", () => mockModel({ exists: jest.fn() }));
jest.mock("@/models/SchoolConfig", () => mockModel({ findOne: jest.fn() }));
jest.mock("@/models/UserNotification", () => mockModel({ create: jest.fn(async () => [{}]) }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: jest.fn(() => ({})) }));
jest.mock("@/lib/media/mediaCleanup", () => ({ deleteMediaAssets: jest.fn() }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));

import Student from "@/models/Student";
import { studentPoints } from "@/lib/points/studentPoints";
import MediaAsset from "@/models/MediaAsset";
import ParentStudentLink from "@/models/ParentStudentLink";
import SchoolConfig from "@/models/SchoolConfig";
import UserNotification from "@/models/UserNotification";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { canSeePhoto, decidePhotos, getOwnPhoto, isPublicPhoto, removeOwnPhoto, sendOwnPhoto, waitingPhotosQuery } from "@/lib/students/studentPhotos";

const OLD = "64b000000000000000000001";
const NEW = "64b000000000000000000002";
const KID = "64b0000000000000000000aa";
const url = (id) => `/api/media/r2/${id}`;
const chain = (value) => { const c = { select: () => c, lean: async () => value }; return c; };
const as = (role, id = "me") => ({ user: { id, role, email: "x@example.com" } });
const asset = { _id: NEW, ownerStudent: KID, purpose: "PROFILE_PHOTO" };

describe("the student", () => {
  it("at a school, sends a photo for approval without changing the approved one", async () => {
    Student.findOne.mockReturnValue(chain({ _id: KID, status: "ACTIVE", photoUrl: url(OLD) }));
    MediaAsset.exists.mockResolvedValue({ _id: NEW });
    const photo = await sendOwnPhoto(as("STUDENT"), NEW);
    expect(photo).toMatchObject({ url: url(OLD), request: { url: url(NEW), status: "PENDING" } });
    expect(Object.keys(Student.updateOne.mock.calls[0][1].$set)).toEqual(["photoRequest"]);
    expect(MediaAsset.exists.mock.calls[0][0]).toMatchObject({ ownerStudent: KID, purpose: "PROFILE_PHOTO" });
    expect(deleteMediaAssets).not.toHaveBeenCalled();
  });

  it.each(["INDEPENDENT", "ALUMNI", "GRADUATED", "TRANSFERRED_OUT"])("without a school (%s), the photo is on the profile at once", async (status) => {
    Student.findOne.mockReturnValue(chain({ _id: KID, status, photoUrl: url(OLD), photoRequest: { asset: NEW, status: "PENDING" } }));
    MediaAsset.exists.mockResolvedValue({ _id: NEW });
    expect(await sendOwnPhoto(as("STUDENT"), NEW)).toEqual({ url: url(NEW), request: null });
    expect(Student.updateOne.mock.calls[0][1]).toEqual({ $set: { photoUrl: url(NEW) }, $unset: { photoRequest: 1 } });
    // The old picture goes; the one now shown stays, also when it was waiting before.
    expect(deleteMediaAssets.mock.calls[0][0]._id).toEqual({ $in: [OLD] });
  });

  it.each(["ACTIVE", "INDEPENDENT"])("needs 100 points first (%s), and one who left school does not", async (status) => {
    MediaAsset.exists.mockResolvedValue({ _id: NEW });
    studentPoints.mockResolvedValueOnce({ total: 90 }).mockResolvedValueOnce({ total: 90 });
    Student.findOne.mockReturnValue(chain({ _id: KID, status, photoUrl: url(OLD) }));
    // The picture they already have stays.
    expect(await getOwnPhoto(as("STUDENT"))).toMatchObject({ url: url(OLD), lock: { points: 90, need: 100 } });
    await expect(sendOwnPhoto(as("STUDENT"), NEW)).rejects.toMatchObject({ status: 403, message: "Reach 100 points to upload your picture. You have 90." });
    expect(Student.updateOne).not.toHaveBeenCalled();
    expect((await getOwnPhoto(as("STUDENT"))).lock).toBeNull();
    Student.findOne.mockReturnValue(chain({ _id: KID, status: "GRADUATED" }));
    studentPoints.mockClear();
    expect((await getOwnPhoto(as("STUDENT"))).lock).toBeNull();
    expect(studentPoints).not.toHaveBeenCalled();
  });

  it("cannot send a picture that is not their own profile photo", async () => {
    Student.findOne.mockReturnValue(chain({ _id: KID }));
    MediaAsset.exists.mockResolvedValue(null);
    await expect(sendOwnPhoto(as("STUDENT"), NEW)).rejects.toMatchObject({ status: 400 });
    expect(Student.updateOne).not.toHaveBeenCalled();
  });

  it("removes a photo at once, and only their own files", async () => {
    Student.findOne.mockReturnValue(chain({ _id: KID, photoUrl: url(OLD), photoRequest: { asset: NEW } }));
    await removeOwnPhoto(as("STUDENT"));
    expect(Student.updateOne.mock.calls[0][1]).toEqual({ $set: { photoUrl: "" }, $unset: { photoRequest: 1 } });
    expect(deleteMediaAssets).toHaveBeenCalledWith({ _id: { $in: [OLD, NEW] }, ownerStudent: KID, purpose: "PROFILE_PHOTO" });
  });
});

describe("approval", () => {
  const items = [{ studentId: KID, assetId: NEW }];

  it("gives a school its own roster, and Praavyo only students without one", () => {
    expect(waitingPhotosQuery(as("SCHOOL_ADMIN", "sch"))).toMatchObject({ school: "sch", status: "ACTIVE" });
    const praavyo = waitingPhotosQuery(as("SUPER_ADMIN"));
    expect(praavyo.status.$in).toContain("INDEPENDENT");
    expect(praavyo.status.$in).not.toContain("ACTIVE");
  });

  it("approves only the picture that was on the screen", async () => {
    Student.findOneAndUpdate.mockReturnValue(chain({ _id: KID, name: "Sita", photoUrl: url(OLD) }));
    expect(await decidePhotos({ session: as("SCHOOL_ADMIN", "sch"), body: { action: "APPROVE", items } })).toBe("1 photo approved.");
    const [query, update] = Student.findOneAndUpdate.mock.calls[0];
    expect(query).toMatchObject({ _id: KID, school: "sch", "photoRequest.asset": NEW, "photoRequest.status": "PENDING" });
    expect(update.$set).toEqual({ photoUrl: url(NEW) });
    expect(deleteMediaAssets.mock.calls[0][0]._id).toEqual({ $in: [OLD] });
    expect(UserNotification.create).toHaveBeenCalledTimes(1);
  });

  it("says so when the photo changed meanwhile", async () => {
    Student.findOneAndUpdate.mockReturnValue(chain(null));
    await expect(decidePhotos({ session: as("SCHOOL_ADMIN"), body: { action: "APPROVE", items } })).rejects.toMatchObject({ status: 409 });
    expect(UserNotification.create).not.toHaveBeenCalled();
  });

  it("needs a reason to return, and refuses ids that are not ids", async () => {
    await expect(decidePhotos({ session: as("SCHOOL_ADMIN"), body: { action: "RETURN", items } })).rejects.toMatchObject({ status: 400 });
    await expect(decidePhotos({ session: as("SCHOOL_ADMIN"), body: { action: "APPROVE", items: [{ studentId: { $ne: null }, assetId: NEW }] } })).rejects.toMatchObject({ status: 400 });
    expect(Student.findOneAndUpdate).not.toHaveBeenCalled();
  });
});

describe("who may see it", () => {
  it("is public only when approved and the profile is public", async () => {
    Student.exists.mockResolvedValue(null);
    expect(await isPublicPhoto(asset)).toBe(false);
    expect(Student.exists.mock.calls[0][0]).toMatchObject({ _id: KID, photoUrl: url(NEW), "publicProfile.visibility": "PUBLIC" });
  });

  it("is open to people on Praavyo only when the student opened the profile", async () => {
    Student.exists.mockResolvedValue({ _id: KID });
    expect(await canSeePhoto(as("TEACHER"), asset)).toBe(true);
    expect(Student.exists.mock.calls[0][0]).toMatchObject({ photoUrl: url(NEW), "publicProfile.visibility": { $in: ["PRAAVYO", "PUBLIC"] } });
  });

  it("otherwise a student sees only their own, a school only its students'", async () => {
    Student.exists.mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: KID }).mockResolvedValue(null);
    expect(await canSeePhoto(as("STUDENT"), asset)).toBe(true);
    expect(Student.exists.mock.calls[1][0]).toMatchObject({ _id: KID, $or: expect.any(Array) });
    await canSeePhoto(as("SCHOOL_ADMIN", "sch"), asset);
    expect(Student.exists.mock.calls[3][0]).toMatchObject({ _id: KID, school: "sch" });
    expect(await canSeePhoto(as("TEACHER"), asset)).toBe(false);
  });

  it.each([
    ["linked, approved", true, true, undefined, true],
    ["not linked", false, true, undefined, false],
    ["still waiting", true, false, undefined, false],
    ["the school switched photos off", true, true, false, false],
  ])("a guardian: %s", async (_name, linked, approved, allowed, open) => {
    ParentStudentLink.exists.mockResolvedValue(linked ? {} : null);
    Student.findOne.mockReturnValue(chain(approved ? { school: "sch" } : null));
    SchoolConfig.findOne.mockReturnValue(chain({ allowStudentPhotoInParentApp: allowed }));
    expect(await canSeePhoto(as("PARENT"), asset)).toBe(open);
  });
});
