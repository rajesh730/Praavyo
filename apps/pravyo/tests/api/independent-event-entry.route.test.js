// What an independent student gets from the shared event screens.
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Event", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/Achievement", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/events/eventRoundAccess", () => ({ canManageEventRounds: jest.fn(() => false), getEnrolledStudentForEvent: jest.fn() }));
jest.mock("@/lib/events/eventResults", () => ({
  ...jest.requireActual("@/lib/events/eventResults"),
  getRoundResultContext: jest.fn(),
  ensureTeamMemberAchievements: jest.fn(async () => false),
}));

import { requireApiSession } from "@/lib/auth/authz";
import Event from "@/models/Event";
import Achievement from "@/models/Achievement";
import { getEnrolledStudentForEvent } from "@/lib/events/eventRoundAccess";
import { getRoundResultContext } from "@/lib/events/eventResults";
import { GET } from "@/app/api/events/[id]/results/route";

const chain = (value) => {
  const query = { populate: () => query, sort: () => query, lean: async () => value };
  return query;
};
const entry = (id, name, school) => ({ studentId: id, student: { _id: id, name }, school, placement: "WINNER" });

it("shows an independent student their own result and nobody else's", async () => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "s1", role: "STUDENT" } } });
  Event.findById.mockReturnValue(chain({ _id: "e1", title: "Speech", eventScope: "PLATFORM", resultsPublished: true }));
  getEnrolledStudentForEvent.mockResolvedValue({ _id: "s1", status: "INDEPENDENT" });
  Achievement.find.mockReturnValue(
    chain([
      { _id: "a1", student: { _id: "s1", name: "Sita" }, school: null },
      { _id: "a2", student: { _id: "s2", name: "Ram" }, school: { _id: "x" } },
      { _id: "a3", student: { _id: "s3", name: "Hari" }, school: null },
    ])
  );
  getRoundResultContext.mockResolvedValue({
    hasRounds: true, rounds: [], finalRound: null,
    certificateEntries: [entry("s1", "Sita", null), entry("s2", "Ram", { _id: "x" }), entry("s3", "Hari", null)],
  });

  const res = await GET(new Request("http://localhost/api"), { params: Promise.resolve({ id: "e1" }) });
  const body = await res.text();
  expect(res.status).toBe(200);
  expect(body).toContain("Sita");
  expect(body).not.toMatch(/Ram|Hari/);
});
