// The cover, photos and social pages of an organisation: how they are saved, and who sees them.
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: jest.fn(() => ({ data: null })) }));
jest.mock("next/navigation", () => ({ redirect: jest.fn(), useRouter: () => ({}), usePathname: () => "/" }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@/lib/talent/organizerHome", () => ({ loadOrganizerProfile: jest.fn() }));
jest.mock("@/lib/media/mediaCleanup", () => ({ deleteMediaAssets: jest.fn() }));
jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn(), findOneAndUpdate: jest.fn() } }));

import { getServerSession } from "next-auth";
import { PATCH } from "@/app/api/organizer/profile/route";
import ProfilePage from "@/app/organizer/profile/page";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { loadOrganizerProfile } from "@/lib/talent/organizerHome";
import { readSocialLinks } from "@/lib/talent/socialLinks";
import MediaAsset from "@/models/MediaAsset";
import User from "@/models/User";
import { draw, linkTo, words } from "../helpers/drawnScreen";

const ME = "64b000000000000000000001";
const OLD = "64b0000000000000000000aa";
const NEW = "64b0000000000000000000bb";
const url = (id) => `/api/media/r2/${id}`;
const save = (body) => PATCH(new Request("http://localhost/api/organizer/profile", { method: "PATCH", body: JSON.stringify(body) }));
const saves = (user) => User.findOneAndUpdate.mockReturnValue({ lean: async () => user });

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: ME, role: "ORGANIZER", status: "APPROVED" } });
  MediaAsset.exists.mockResolvedValue({ _id: NEW });
  User.findById.mockReturnValue({ select: () => ({ lean: async () => ({ organizationCoverUrl: url(OLD) }) }) });
});

it("keeps only real links to the four sites", () => {
  expect(readSocialLinks({ facebook: "facebook.com/eca", instagram: " http://www.instagram.com/eca/ ", youtube: "", other: "x" })).toEqual({
    links: { facebook: "https://facebook.com/eca", instagram: "https://www.instagram.com/eca/" }, error: "",
  });
  for (const bad of ["javascript:alert(1)", "https://evil.example/facebook.com", "https://facebook.com.evil.example/a", "eca academy", "https://facebook.com"]) {
    expect(readSocialLinks({ facebook: bad })).toEqual({ links: {}, error: expect.stringContaining("Facebook") });
  }
});

it("sets the cover, and deletes only the cover it replaces", async () => {
  saves({ organizationCoverUrl: url(NEW) });
  const response = await save({ coverUrl: url(NEW) });
  expect(response.status).toBe(200);
  expect((await response.json()).data.profile.coverUrl).toBe(url(NEW));
  expect(MediaAsset.exists).toHaveBeenCalledWith(expect.objectContaining({ _id: NEW, school: ME, purpose: "ORGANIZER_COVER" }));
  expect(deleteMediaAssets.mock.calls).toEqual([[{ _id: OLD, school: ME, purpose: "ORGANIZER_COVER" }]]);
});

it("refuses a picture that is not its own, or from another place, or an empty request", async () => {
  MediaAsset.exists.mockResolvedValue(null);
  for (const body of [{ coverUrl: url(NEW) }, { addPhoto: url(NEW) }, { logoUrl: "https://evil.example/a.png" }, { addPhoto: "" }, {}]) expect((await save(body)).status).toBe(400);
  expect(User.findOneAndUpdate).not.toHaveBeenCalled();
  expect(deleteMediaAssets).not.toHaveBeenCalled();
});

it("adds up to twelve photos, and does not keep the file of one too many", async () => {
  saves({ organizationPhotos: [url(NEW)] });
  expect((await save({ addPhoto: url(NEW) })).status).toBe(200);
  expect(User.findOneAndUpdate.mock.calls[0][0]).toMatchObject({ _id: ME, role: "ORGANIZER", "organizationPhotos.11": { $exists: false } });
  saves(null);
  expect((await save({ addPhoto: url(NEW) })).status).toBe(409);
  expect(deleteMediaAssets).toHaveBeenCalledWith({ _id: NEW, school: ME, purpose: "ORGANIZER_PHOTO" });
});

it("deletes only a photo that is on its own profile", async () => {
  saves(null);
  expect((await save({ removePhoto: url(OLD) })).status).toBe(404);
  expect(deleteMediaAssets).not.toHaveBeenCalled();
  saves({ organizationPhotos: [] });
  expect((await save({ removePhoto: url(OLD) })).status).toBe(200);
  expect(deleteMediaAssets).toHaveBeenCalledWith({ _id: OLD, school: ME, purpose: "ORGANIZER_PHOTO" });
});

it("gives every part of My Profile its own place to add or change it", async () => {
  const empty = { id: ME, name: "Club", type: "Music", logoUrl: "", coverUrl: "", about: "", specialities: [], photos: [], social: {}, mapUrl: "", phone: "9800000000", eventCount: 0, trainingCount: 0 };
  loadOrganizerProfile.mockResolvedValue(empty);
  const html = draw(await ProfilePage());
  for (const [text, part] of [["Add logo", "pictures"], ["Write what you do", "about"], ["Add what you are good at", "speciality"], ["Add photos of your work", "photos"], ["Add Facebook, Instagram and more", "social"], ["Add your place on the map", "location"]]) {
    expect(linkTo(html, text)).toBe(`/organizer/profile/manage#${part}`);
  }
  loadOrganizerProfile.mockResolvedValue({ ...empty, logoUrl: url(OLD), coverUrl: url(NEW), about: "We teach.", specialities: ["Guitar"], photos: [url(OLD)], social: { facebook: "https://facebook.com/eca" } });
  const full = draw(await ProfilePage());
  expect(full).toContain('href="https://facebook.com/eca"');
  expect(words(full)).not.toMatch(/Add (logo|cover|photos|Facebook)|Write what/);
});
