/** Organisations on the public pages: who is shown, what is told of them, and how their logo gets there. */
function mockRows(rows) { const q = {}; for (const m of ["select", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), exists: jest.fn() } }));
jest.mock("@/models/Training", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/TrainingRegistration", () => ({ __esModule: true, default: { aggregate: jest.fn(async () => []) } }));
jest.mock("@/lib/public/publicWinners", () => ({ getWinners: jest.fn(async () => []) }));
jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: { create: jest.fn(), findOne: jest.fn() } }));
jest.mock("@/lib/media/r2Storage", () => ({ isR2Configured: jest.fn(() => true), putR2Object: jest.fn(), getR2Object: jest.fn(), bucketForVisibility: (visibility) => visibility }));
jest.mock("@/lib/media/mediaCleanup", () => ({ deleteMediaAssets: jest.fn() }));
jest.mock("@/lib/public/publicEventsHub", () => ({ getPublicEventsHubData: jest.fn(async () => ({ events: [] })) }));
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicExplorePanel", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicSmallPrint", () => ({ __esModule: true, default: () => null }));
jest.mock("@/lib/client/useRealtimeChannel", () => ({ __esModule: true, default: () => {} }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));

import OrganisationPage from "@/app/organisations/[id]/page";
import OrganisationsPage from "@/app/organisations/page";
import OrganizerApplyPage from "@/app/organizer/apply/page";
import OrganizerApplications from "@/components/admin/OrganizerApplications";
import { OrganisationsCard, OrganisationsRow } from "@/components/public/Organisations";
import { ORGANIZERS } from "@/lib/admin/accounts";
import { deleteMediaAssets } from "@/lib/media/mediaCleanup";
import { keepApplicationLogo, publishApplicationLogo, readApplicationLogo } from "@/lib/media/applicationLogo";
import { getR2Object, putR2Object } from "@/lib/media/r2Storage";
import { getPublicEventsHubData } from "@/lib/public/publicEventsHub";
import ProfileTodo from "@/components/organizer/ProfileTodo";
import { getWinners } from "@/lib/public/publicWinners";
import { organizerCardForStudents } from "@/lib/talent/organizerBranding";
import { readSpecialities } from "@/lib/talent/specialities";
import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import { PUBLIC_ORGANISATION, publicOrganisationHref, takeTurns } from "@/lib/public/publicOrganisations";
import MediaAsset from "@/models/MediaAsset";
import User from "@/models/User";
import { draw, linkTo, words } from "../helpers/drawnScreen";

const ID = "64b000000000000000000001";
const LOGO = `/api/media/r2/${ID}`;
const academy = {
  _id: ID, organizationName: "ECA Academy", organizationType: "Music", organizationAbout: "We teach music.", organizationLogoUrl: LOGO,
  website: "https://eca.example", district: "Kaski", municipality: "Pokhara", name: "Deepa Karki", phone: "9800000099", email: "deepa@eca.example",
};
const many = (count) => Array.from({ length: count }, (_, at) => ({ id: `o${at}`, name: `Club ${at}`, logoUrl: LOGO }));

beforeEach(() => {
  jest.clearAllMocks();
  Training.find.mockReturnValue(mockRows([]));
  getPublicEventsHubData.mockResolvedValue({ events: [] });
});

describe("who is shown", () => {
  it("is every one that is approved, active and not hidden, with or without a logo", () => {
    expect(PUBLIC_ORGANISATION).toEqual({
      role: "ORGANIZER", status: { $in: ["APPROVED", "SUBSCRIBED"] }, organizationHidden: { $ne: true },
    });
  });

  it("is six at a time, and all take their turn", () => {
    expect(takeTurns(many(6))).toEqual({ shown: many(6), more: false });
    const seen = new Set();
    for (let day = 0; day < 8; day += 1) {
      const { shown, more } = takeTurns(many(8), new Date(Date.UTC(2026, 11, 26 + day)));
      expect([shown.length, new Set(shown.map(({ id }) => id)).size, more]).toEqual([6, 6, true]);
      shown.forEach(({ id }) => seen.add(id));
    }
    expect(seen.size).toBe(8);
  });
});

describe("what a visitor sees", () => {
  it("beside the page and in the row of a phone: the logos, and never a way to register that a school could take for its own", () => {
    for (const Part of [OrganisationsCard, OrganisationsRow]) {
      const html = draw(<Part shown={many(2)} more />);
      expect(linkTo(html, "C Club 1") || linkTo(html, "Club 1")).toBe("/organisations/o1");
      expect(linkTo(html, "See all")).toBe("/organisations");
      expect(html).not.toMatch(/Register|organizer\/apply/);
      expect(draw(<Part shown={[]} more={false} />)).toBe("");
      expect(words(draw(<Part shown={[{ id: "o1", name: "ECA Academy", logoUrl: "" }]} more={false} />))).toBe("Organisations E ECA Academy");
    }
  });

  it("on its page: what it does, its website and its own events, never a phone, email or person", async () => {
    User.findOne.mockReturnValue(mockRows(academy));
    const event = (id, organizerId) => ({ id, organizerId, title: `Quiz ${id}`, date: null, organizerName: "ECA Academy", status: { key: "live", label: "Live", tone: "success" } });
    getPublicEventsHubData.mockResolvedValue({ events: [event("e1", ID), event("e2", "other"), event("e3", "")] });
    const html = draw(await OrganisationPage({ params: Promise.resolve({ id: ID }) }));
    expect(User.findOne.mock.calls[0][0]).toMatchObject({ ...PUBLIC_ORGANISATION, _id: ID });
    expect(words(html)).toContain("ECA Academy Music · Pokhara, Kaski eca.example About We teach music. Events");
    expect(html).toContain('href="/events/e1"');
    expect(html).not.toMatch(/\/events\/e[23]|9800000099|deepa|Deepa/);
  });

  it("its speciality, map, trainings and winners, and no empty heading", async () => {
    const page = async () => draw(await OrganisationPage({ params: Promise.resolve({ id: ID }) }));
    const map = "https://www.google.com/maps/embed?pb=!1m18!2d85.3364!3d27.7323";
    User.findOne.mockReturnValue(mockRows({ ...academy, organizationSpecialities: ["Guitar", "Dance"], organizationMapUrl: map }));
    Training.find.mockReturnValue(mockRows([{ _id: "t1", title: "Guitar for beginners", audience: "STUDENTS", grades: ["Grade 4"], duration: "5 days" }]));
    TrainingRegistration.aggregate.mockResolvedValueOnce([{ _id: "t1", schools: 2 }]);
    getWinners.mockResolvedValueOnce([{ id: "a1", name: "Sita Rai", prize: "Winner", schoolId: "s1", schoolName: "Hill School", grade: "Grade 4", url: "", event: { title: "Song contest", href: "/events/e1" } }]);
    const html = await page();
    expect(words(html)).toContain("Speciality Guitar Dance Location Get directions");
    expect(html).toContain(`src="${map}"`);
    expect(words(html)).toMatch(/Trainings Guitar for beginners Students, Grade 4\s?· 5 days\s?· 2 schools Winners Sita Rai Winner/);
    expect(getWinners).toHaveBeenCalledWith({ ownerType: "ORGANIZER", ownerId: ID });
    expect(Training.find.mock.calls[0][0]).toMatchObject({ ownerType: "ORGANIZER", organizer: ID, status: { $in: expect.not.arrayContaining(["DRAFT"]) } });

    Training.find.mockReturnValue(mockRows([]));
    User.findOne.mockReturnValue(mockRows({ ...academy, organizationMapUrl: "https://evil.example/maps/embed" }));
    const bare = await page();
    expect(bare).not.toMatch(/<iframe|evil/);
    expect(words(bare)).not.toMatch(/Events|Trainings|Winners|Speciality|Location/);
  });

  it("a link from its events only while it has a public profile", async () => {
    User.exists.mockResolvedValueOnce({ _id: ID }).mockResolvedValueOnce(null);
    expect(await publicOrganisationHref(ID)).toBe(`/organisations/${ID}`);
    expect(await publicOrganisationHref(ID)).toBe("");
    expect(await publicOrganisationHref("x")).toBe("");
  });

  it("nothing of one that is hidden or unknown, nor a link that is not a website", async () => {
    User.findOne.mockReturnValue(mockRows(null));
    await expect(OrganisationPage({ params: Promise.resolve({ id: ID }) })).rejects.toThrow("404");
    await expect(OrganisationPage({ params: Promise.resolve({ id: "x" }) })).rejects.toThrow("404");
    User.findOne.mockReturnValue(mockRows({ ...academy, website: "javascript:alert(1)" }));
    expect(draw(await OrganisationPage({ params: Promise.resolve({ id: ID }) }))).not.toContain("javascript:");
  });

  it("in the full list", async () => {
    User.find.mockReturnValue(mockRows([academy]));
    const html = draw(await OrganisationsPage());
    expect(html).toContain(`href="/organisations/${ID}"`);
    expect(html).not.toMatch(/9800000099|deepa|Register/);
  });
});

describe("the profile it fills in", () => {
  it("takes a speciality as it is typed: each once, eight at most", () => {
    expect(readSpecialities(" Music,dance , music,,Chess\nArt ")).toEqual(["Music", "dance", "Chess", "Art"]);
    expect(readSpecialities(Array.from({ length: 12 }, (_, at) => `Skill ${at}`))).toHaveLength(8);
    expect(readSpecialities(undefined)).toEqual([]);
  });

  it("asks on Home only for what is missing", () => {
    const full = { logoUrl: LOGO, about: "Music", specialities: ["Guitar"], mapUrl: "m", coverUrl: LOGO, photos: [LOGO] };
    expect(draw(<ProfileTodo organizer={full} />)).toBe("");
    expect(words(draw(<ProfileTodo organizer={{ ...full, logoUrl: "", mapUrl: "" }} />))).toBe("Finish your public profile Add your logo Add your place on the map");
  });

  it("gives a student no person, phone or email", () => {
    expect(JSON.stringify(organizerCardForStudents(academy))).not.toMatch(/9800000099|deepa|Deepa/);
    expect(organizerCardForStudents(academy)).toMatchObject({ name: "ECA Academy", about: "We teach music." });
  });
});

describe("the logo sent with the form to join", () => {
  const webp = Buffer.concat([Buffer.from("RIFF0000WEBP"), Buffer.alloc(20)]);
  const sent = (bytes, type = "image/webp") => `data:${type};base64,${bytes.toString("base64")}`;

  it("is optional, and only a small real picture is taken", () => {
    expect(draw(<OrganizerApplyPage />)).toContain("Logo (optional)");
    expect(readApplicationLogo("")).toBe(null);
    expect(readApplicationLogo(sent(webp))).toEqual(webp);
    expect(readApplicationLogo(sent(Buffer.from("<svg onload=alert(1)>")))).toBe(false);
    expect(readApplicationLogo(sent(webp, "image/svg+xml"))).toBe(false);
    expect(readApplicationLogo(sent(Buffer.concat([webp, Buffer.alloc(300_000)])))).toBe(false);
    expect(readApplicationLogo({ a: 1 })).toBe(false);
  });

  it("stays private until the organisation is approved, then belongs to its account", async () => {
    MediaAsset.create.mockResolvedValueOnce({ _id: "kept" }).mockResolvedValueOnce({ _id: ID });
    expect(await keepApplicationLogo("app1", webp)).toBe("kept");
    expect(MediaAsset.create.mock.calls[0][0]).toMatchObject({ visibility: "PRIVATE", purpose: "ORGANIZER_LOGO" });
    MediaAsset.findOne.mockReturnValue({ lean: async () => ({ _id: "kept", storageKey: "k", visibility: "PRIVATE" }) });
    getR2Object.mockResolvedValue({ Body: { transformToByteArray: async () => new Uint8Array(webp) } });
    expect(await publishApplicationLogo("kept", "org1")).toBe(LOGO);
    expect(MediaAsset.create.mock.calls[1][0]).toMatchObject({ visibility: "PUBLIC", school: "org1" });
    expect(putR2Object.mock.calls.map(([{ visibility }]) => visibility)).toEqual(["PRIVATE", "PUBLIC"]);
    expect(deleteMediaAssets).toHaveBeenCalledWith(expect.objectContaining({ _id: "kept", visibility: "PRIVATE" }));
  });

  it("never stops an application or an approval when the storage fails", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    putR2Object.mockRejectedValueOnce(new Error("down"));
    expect(await keepApplicationLogo("app1", webp)).toBe(null);
    getR2Object.mockRejectedValueOnce(new Error("down"));
    expect(await publishApplicationLogo("kept", "org1")).toBe("");
    expect(deleteMediaAssets).not.toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("is seen by Super Admin before deciding", () => {
    const application = { id: "a1", organizationName: "ECA Academy", organizationType: "Music", interests: [], logoUrl: LOGO };
    expect(draw(<OrganizerApplications applications={[application]} onReviewed={() => {}} />)).toContain(`src="${LOGO}"`);
  });
});

it("tells Super Admin that an active organisation is hidden", () => {
  const unseen = (row) => ORGANIZERS.read({ id: "o1", status: "APPROVED", ...row }).unseen;
  expect(unseen({})).toBe("");
  expect(unseen({ hidden: true })).toBe("Hidden from public pages");
  expect(unseen({ status: "UNSUBSCRIBED", hidden: true })).toBe("");
});
