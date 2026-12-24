// Correcting one student's published card, for CAS and the Internal Exam: the
// school only, open screens refresh, and Super Admin's activity list says that
// a card was corrected without saying whose, or why.
jest.mock("@pravyo/cas/lib/http/casAccess", () => ({
  ...jest.requireActual("@pravyo/cas/lib/http/casAccess"), getActor: jest.fn(),
}));
jest.mock("@pravyo/cas/lib/report/casCorrectionService", () => ({ loadCasCorrection: jest.fn(), correctCasCard: jest.fn() }));
jest.mock("@pravyo/cas/lib/internal-exam/internalCorrection", () => ({ loadInternalCorrection: jest.fn(), correctInternalCard: jest.fn() }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@pravyo/db/platformTracking", () => ({
  ...jest.requireActual("@pravyo/db/platformTracking"), recordActivity: jest.fn(),
}));
function mockExam() {
  return { __esModule: true, default: { findOne: () => ({ select: () => ({ lean: async () => ({ name: "First Terminal" }) }) }) } };
}
jest.mock("@pravyo/db/models/cas/CasExam", () => mockExam());
jest.mock("@pravyo/db/models/cas/InternalExam", () => mockExam());

import { getActor, HttpError } from "@pravyo/cas/lib/http/casAccess";
import { correctCasCard, loadCasCorrection } from "@pravyo/cas/lib/report/casCorrectionService";
import { correctInternalCard, loadInternalCorrection } from "@pravyo/cas/lib/internal-exam/internalCorrection";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { recordActivity } from "@pravyo/db/platformTracking";
import { PLATFORM_ACTIVITY_ACTIONS } from "@pravyo/core/platformActivityActions";
import { GET as casGet, POST as casPost } from "@/app/api/cas/results/correct/route";
import { GET as internalGet, POST as internalPost } from "@/app/api/cas/internal-exams/correct/route";

const EXAM = "e".repeat(24);
const school = { id: "s1", role: "SCHOOL_ADMIN", school: "s1", name: "Green School" };
const read = async (route) => {
  const response = await route(new Request("http://localhost/api?report=card1"), {});
  return { status: response.status, body: await response.json() };
};
const send = async (route, body) => {
  const response = await route(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), {});
  return { status: response.status, body: await response.json() };
};
const saved = {
  report: "card1", grade: "Grade 3", student: "ram", exam: EXAM, gpa: { from: null, to: 3.6 }, correctedOn: "2083/09/08",
  changes: [{ subject: "maths", titleEn: "Mathematics", from: { grade: "NG" }, to: { grade: "A" } }, { subject: "english", titleEn: "English" }],
};
const request = { report: "card1", corrections: 0, reason: "Ram was ill" };

beforeEach(() => getActor.mockResolvedValue(school));

describe.each([
  ["CAS", casGet, casPost, loadCasCorrection, correctCasCard, "CAS_RESULT_CORRECTED", "CasExam"],
  ["Internal exam", internalGet, internalPost, loadInternalCorrection, correctInternalCard, "INTERNAL_RESULT_CORRECTED", "InternalExam"],
])("%s correction", (label, get, post, load, correct, action, target) => {
  it("opens the card with the marks behind it", async () => {
    load.mockResolvedValue({ report: "card1", subjects: [] });
    const { status, body } = await read(get);
    expect(status).toBe(200);
    expect(body.data).toEqual({ report: "card1", subjects: [] });
    expect(load).toHaveBeenCalledWith(school, { report: "card1" });
  });

  it("saves the correction and refreshes every open screen", async () => {
    correct.mockResolvedValue(saved);
    const { status, body } = await send(post, request);
    expect(status).toBe(200);
    expect(body.data).toEqual(saved);
    expect(correct).toHaveBeenCalledWith(school, request);
    expect(publishRealtimeEvent.mock.calls).toEqual([
      ["cas-assessment:s1", { type: "CAS_ASSESSMENT_CHANGED", exam: EXAM, grade: "Grade 3" }],
    ]);
  });

  it("tells Super Admin that a card was corrected, not whose or why", async () => {
    correct.mockResolvedValue(saved);
    await send(post, request);
    expect(PLATFORM_ACTIVITY_ACTIONS[action].group).toBe("Results");
    expect(recordActivity).toHaveBeenCalledTimes(1);
    const { req, ...entry } = recordActivity.mock.calls[0][0];
    expect(entry).toMatchObject({
      action, school: "s1", target: { type: target, id: EXAM, name: "First Terminal" }, details: { grade: "Grade 3" },
    });
    expect(entry.summary).toMatch(/Corrected one student's .*First Terminal, Grade 3/);
    expect(JSON.stringify(entry)).not.toMatch(/ram|ill|Mathematics/i);
  });

  it("changes nothing else when the correction is refused", async () => {
    correct.mockRejectedValue(new HttpError("These marks are the same as the card.", 409));
    const { status, body } = await send(post, request);
    expect(status).toBe(409);
    expect(body.error).toBe("These marks are the same as the card.");
    expect(publishRealtimeEvent).not.toHaveBeenCalled();
    expect(recordActivity).not.toHaveBeenCalled();
  });

  it("is for the school only", async () => {
    getActor.mockResolvedValue({ id: "t1", role: "TEACHER", school: "s1" });
    expect((await read(get)).status).toBe(403);
    expect((await send(post, request)).status).toBe(403);
    expect(load).not.toHaveBeenCalled();
    expect(correct).not.toHaveBeenCalled();
  });
});
