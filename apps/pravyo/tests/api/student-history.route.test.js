const mockChain = (value) => { const c = { select: () => c, sort: () => c, populate: () => c, lean: async () => value }; return c; };
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn(async () => ({ session: { user: { id: "s1", role: "STUDENT" } } })) }));
jest.mock("@/lib/students/studentIdentity", () => ({ buildOwnRecordsLookupForSession: () => ({ _id: "s1" }) }));
for (const name of ["Event", "PerformanceProgram", "Training"]) jest.doMock(`@/models/${name}`, () => ({}));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: () => mockChain({ _id: "s1", name: "Sita", enrollments: [] }) } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: () => mockChain([]) } }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { find: () => mockChain([]) } }));
jest.mock("@/models/Achievement", () => ({ __esModule: true, default: { find: jest.fn() } }));
import Achievement from "@/models/Achievement";
import { GET } from "@/app/api/student/history/route";

const issued = (id, extra) => ({ _id: id, title: id, certificateUrl: `/certificates/${id}`, certificateIssuedAt: new Date(), certificateState: "CERTIFICATE_ACTIVE", ...extra });

it("puts prizes in achievements and every issued certificate in certificates", async () => {
  Achievement.find.mockReturnValue(mockChain([
    issued("win", { placement: "WINNER", event: { title: "Quiz", resultsPublished: true } }),
    issued("joined", { placement: "PARTICIPANT", event: { title: "Quiz 2", resultsPublished: true } }),
    issued("course", { placement: "PARTICIPANT", training: { title: "First Aid" } }),
    issued("revoked", { placement: "WINNER", certificateRevokedAt: new Date(), certificateState: "CERTIFICATE_REVOKED" }),
    { _id: "draft", title: "draft", placement: "WINNER", certificateUrl: "", event: { title: "Draft", resultsPublished: false } },
  ]));
  const { data } = await (await GET()).json();
  expect(data.achievements.map((row) => row.id)).toEqual(["win"]);
  expect(data.certificates.map((row) => row.id)).toEqual(["win", "joined", "course"]);
  expect(data.certificates[2]).toMatchObject({ kind: "TRAINING", eventTitle: "First Aid" });
});
