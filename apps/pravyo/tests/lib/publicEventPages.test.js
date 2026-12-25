// What a visitor reads on a public event and a public training.
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), findOne: jest.fn() } }; }
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Achievement", () => mockModel());
jest.mock("@/models/Event", () => mockModel());
jest.mock("@/models/EventNotice", () => mockModel());
jest.mock("@/models/ParticipationRequest", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/lib/students/independentStudents", () => ({ isSelfSignupOpen: async () => true }));
jest.mock("@/lib/talent/organizerBranding", () => ({ loadOrganizerBrands: async () => ({}), organizerBrandFor: () => ({ name: "Music Club" }) }));
jest.mock("@/lib/trainings/publicTrainings", () => ({ getPublicTraining: jest.fn(), getPublicTrainings: jest.fn() }));
jest.mock("@/components/events/PublicEventNoticeList", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/public/PublicExplorePanel", () => ({ __esModule: true, default: () => null }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

import Event from "@/models/Event";
import ParticipationRequest from "@/models/ParticipationRequest";
import EventPage from "@/app/events/[id]/page";
import TrainingPage from "@/app/trainings/[id]/page";
import TrainingsPage from "@/app/trainings/page";
import { getPublicTraining, getPublicTrainings } from "@/lib/trainings/publicTrainings";
import { draw, linkTo, words } from "../helpers/drawnScreen";

const DAY = 86400000;
const inDays = (days) => new Date(Date.now() + days * DAY);
const params = Promise.resolve({ id: "665000000000000000000001" });
const school = { _id: "665000000000000000000002", schoolName: "Green School", schoolLocation: "Banepa" };

describe("a public event", () => {
  const event = (patch) => ({
    _id: "665000000000000000000001", title: "District Quiz", description: "Teams of three.", eventType: "QUIZ", eventScope: "PLATFORM", status: "APPROVED",
    date: inDays(20), registrationDeadline: inDays(10), location: "City Hall", startTime: "10:00", endTime: "13:00", participationFormat: "TEAM", eligibleGrades: ["Grade 6", "Grade 7", "Grade 8"],
    maxParticipantsPerSchool: 3, resultsPublished: false, publicResultsEnabled: true, ...patch,
  });
  const page = async (patch, requests = []) => {
    Event.findOne.mockReturnValue(mockRows(event(patch)));
    ParticipationRequest.find.mockReturnValue(mockRows(requests));
    return draw(await EventPage({ params }));
  };

  it("says who holds it, where, for whom and until when to join, on a phone too", async () => {
    const html = await page();
    for (const text of ["Music Club", "City Hall", "10:00 AM to 1:00 PM", "Grades 6–8", "Last day to join"]) expect(words(html)).toContain(text);
    expect(html).not.toContain("hidden sm:");
  });

  it("leaves out what a visitor does not need, and what is still empty", async () => {
    expect(words(await page())).not.toMatch(/\bPublic\b|per School|Results|taking part|No schools|\b0\b/i);
  });

  it("lists the schools that take part, once there are any", async () => {
    const html = await page({}, [{ school, student: "s1" }, { school, student: "s2" }]);
    expect(words(html)).toContain("Schools taking part 1");
    expect(linkTo(html, "Green School Banepa")).toBe(`/schools/${school._id}`);
  });

  it("invites only while it can still be joined", async () => {
    expect(words(await page())).toContain("Register your school");
    expect(words(await page({ registrationDeadline: inDays(-1) }))).not.toMatch(/Register your school|Last day to join/);
    expect(words(await page({ registrationDeadline: null, date: inDays(-1) }))).not.toContain("Register your school");
    // Other schools cannot join a school's own event.
    expect(words(await page({ eventScope: "SCHOOL", school }))).not.toContain("Register your school");
  });

  it("offers the way to all events when the address is wrong", async () => {
    Event.findOne.mockReturnValue(mockRows(null));
    for (const id of ["665000000000000000000009", "not-an-id"]) {
      const html = draw(await EventPage({ params: Promise.resolve({ id }) }));
      expect(words(html)).toContain("Event not found");
      expect(linkTo(html, "See all events")).toBe("/events");
    }
    expect(Event.findOne).not.toHaveBeenCalledWith(expect.objectContaining({ _id: "not-an-id" }));
  });

  it("speaks of results only when it is over", async () => {
    expect(words(await page({ date: inDays(-1), registrationDeadline: inDays(-5) }))).toContain("Results Not published yet");
  });
});

describe("a public training", () => {
  const page = async ({ training, ...more } = {}) => {
    getPublicTraining.mockResolvedValue({
      training: { id: "t1", title: "Robotics basics", description: "Build a robot.", audience: "STUDENTS", grades: ["Grade 7", "Grade 8", "Grade 9"], duration: "3 days", registrationOpen: true, registrationDeadline: inDays(5).toISOString(), ...training },
      schools: [], certificates: [], totals: { schools: 0, registered: 0, certificates: 0 }, ...more,
    });
    return draw(await TrainingPage({ params }));
  };

  it("says for whom, how long and until when to register, each once", async () => {
    const text = words(await page());
    for (const part of ["Students, Grades 7–9", "3 days", "Last day to register"]) expect(text.split(part)).toHaveLength(2);
  });

  it("leaves out what is still empty or not known", async () => {
    expect(words(await page({ training: { duration: "", registrationDeadline: null } }))).not.toMatch(/\b0\b|—|No school|Certificates|Last day/);
  });

  it("tells a school where to register by the name of today, and only while it can", async () => {
    expect(words(await page())).toContain("Events → Trainings");
    expect(words(await page())).not.toContain("Platform Events");
    expect(words(await page({ training: { registrationOpen: false } }))).not.toMatch(/Events → Trainings|Last day/);
  });

  it("gives each school one line: how many learned there and how many got a certificate", async () => {
    const html = await page({
      schools: [
        { id: "s1", name: "Green School", location: "Banepa", registered: 24, certified: 20, stage: "CERTIFIED", trainingDate: "2026-12-01T00:00:00Z" },
        { id: "s2", name: "Hill School", location: "", registered: 12, certified: 0, stage: "REGISTERED", trainingDate: null },
      ],
      totals: { schools: 2, registered: 36, certificates: 20 },
    });
    expect(words(html)).toContain("Schools taking part 2");
    expect(words(html)).toContain("24 students · 20 certificates");
    expect(words(html)).toContain("12 students");
    expect(words(html)).not.toMatch(/\b0 |certified|undefined/);
  });
});

describe("the public trainings", () => {
  const training = { id: "t1", title: "Robotics basics", audience: "STUDENTS", grades: ["Grade 9", "Grade 8", "Grade 10"], duration: "3 days", registrationOpen: true, schoolCount: 0, certificateCount: 0 };
  const list = async (...trainings) => {
    getPublicTrainings.mockResolvedValue(trainings);
    return draw(await TrainingsPage());
  };

  it("are one row each, without the numbers that are still zero", async () => {
    const html = await list(training);
    expect(linkTo(html, "Robotics basics Registration open Students, Grades 8–10 · 3 days")).toBe("/trainings/t1");
  });

  it("say how far a training has come", async () => {
    expect(words(await list({ ...training, audience: "TEACHERS", grades: [], registrationOpen: false, schoolCount: 1, certificateCount: 21 })))
      .toContain("Robotics basics Teachers · 3 days 1 school · 21 certificates");
  });
});
