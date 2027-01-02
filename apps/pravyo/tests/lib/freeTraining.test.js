/** The free UI/UX training: its days, its 30 seats, and what each person can do. */
jest.mock("@/models/FreeTrainingList", () => ({ __esModule: true, default: { findById: jest.fn(), updateOne: jest.fn(async () => ({})) } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/User", () => ({}));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

import { TrainingAction } from "@/components/freeTraining/FreeTrainingPage";
import FreeTrainingNotice, { seenMark } from "@/components/freeTraining/FreeTrainingNotice";
import TrainingCountdown from "@/components/freeTraining/TrainingCountdown";
import TrainingAttendance from "@/components/freeTraining/TrainingAttendance";
import TrainingPoster from "@/components/freeTraining/TrainingPoster";
import { calendarLink, countdownTarget, digits, phaseAt, timeLeft, trainingWords } from "@/lib/freeTraining/training";
import { leave, listForAdmin, placeOf, register, saveAttendance, saveClassLink } from "@/lib/freeTraining/seats";
import FreeTrainingList from "@/models/FreeTrainingList";
import Student from "@/models/Student";
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

const nepal = (text) => new Date(`${text}+05:45`).getTime();
const FRIDAY = nepal("2027-01-01T12:00:00");
const people = (count) => Array.from({ length: count }, (_, i) => ({ student: `s${i + 1}` }));
const holds = (list) => FreeTrainingList.findById.mockReturnValue({ lean: async () => list });
beforeEach(() => { jest.clearAllMocks(); holds(null); });

it("opens on Friday at 10, starts on Monday and is gone on Tuesday, in Nepal's time", () => {
  expect(new Date("2027-01-01").getUTCDay()).toBe(5);
  expect(new Date("2027-01-04").getUTCDay()).toBe(1);
  expect(phaseAt(nepal("2027-01-01T09:59:59"))).toBe("SOON");
  expect(phaseAt(nepal("2027-01-01T10:00:00"))).toBe("OPEN");
  expect(phaseAt(nepal("2027-01-03T23:59:59"))).toBe("OPEN");
  expect(phaseAt(nepal("2027-01-04T00:00:00"))).toBe("STARTED");
  expect(phaseAt(nepal("2027-01-05T00:00:00"))).toBe("OVER");
});

it("counts down to the next step", () => {
  expect(timeLeft(countdownTarget("SOON"), nepal("2026-12-30T08:58:57"))).toEqual({ days: 2, hours: 1, minutes: 1, seconds: 3 });
  expect(timeLeft(10, 20)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  expect(countdownTarget("STARTED")).toBeNull();
  expect(words(draw(<TrainingCountdown phase="SOON" now={nepal("2026-12-30T08:58:57")} />))).toContain("Registration opens in 02 days 01 hours 01 min 03 sec Friday, 1 January");
  expect(words(draw(<TrainingCountdown phase="OPEN" now={FRIDAY} language="ne" />))).toContain("०२ दिन");
  expect(digits("30", "en")).toBe("30");
});

it("has every word in both languages", () => {
  expect(Object.keys(trainingWords("ne"))).toEqual(Object.keys(trainingWords("en")));
  expect(words(draw(<TrainingPoster language="ne" />))).toContain("निःशुल्क");
  expect(draw(<TrainingPoster />)).toContain('aria-label="FREE"');
});

it("opens the pop-up once a day in Nepal, and again when registration opens", () => {
  expect(seenMark(nepal("2026-12-30T00:10:00"), "SOON")).toBe("2026-12-30 SOON");
  expect(seenMark(nepal("2027-01-01T09:00:00"), "SOON")).not.toBe(seenMark(FRIDAY, "OPEN"));
  // The server draws nothing: the time is only known in the browser.
  expect(draw(<FreeTrainingNotice />)).toBe("");
});

it("puts the right day in the calendar", () => {
  expect(calendarLink("SOON")).toContain("20270101T041500Z");
  expect(calendarLink("OPEN")).toContain("20270104%2F20270105");
});

it("gives 30 seats in the order of registering; the rest wait, and never see the class link", () => {
  const list = { people: people(32), classLink: "https://meet.example/x" };
  expect(placeOf(list, "s30", "OPEN")).toMatchObject({ left: 0, mine: { seat: 30 }, classLink: "https://meet.example/x" });
  expect(placeOf(list, "s31", "OPEN")).toMatchObject({ mine: { waiting: 1 }, classLink: "" });
  expect(placeOf(list, null, "OPEN")).toMatchObject({ mine: null, classLink: "" });
  // One seat given back: the first one waiting has it.
  expect(placeOf({ ...list, people: list.people.slice(1) }, "s31", "OPEN").mine).toEqual({ seat: 30 });
  expect(placeOf(null, "s1", "OPEN")).toMatchObject({ left: 30, mine: null });
});

it("registers only while it is open, and nobody twice", async () => {
  await expect(register("s1", nepal("2026-12-31T10:00:00"))).rejects.toMatchObject({ status: 409 });
  await expect(register("s1", nepal("2027-01-04T08:00:00"))).rejects.toMatchObject({ status: 409 });
  await expect(leave("s1", nepal("2027-01-04T08:00:00"))).rejects.toMatchObject({ status: 409 });
  expect(FreeTrainingList.updateOne).not.toHaveBeenCalled();

  holds({ people: people(1) });
  FreeTrainingList.updateOne.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: 11000 }));
  expect((await register("s1", FRIDAY)).mine).toEqual({ seat: 1 });
  const [first, second] = FreeTrainingList.updateOne.mock.calls;
  expect(first[0]["people.student"]).toEqual({ $ne: "s1" });
  expect(second[0]["people.student"]).toEqual({ $ne: "s1" });
  expect(second[2]).toBeUndefined();
});

it("shows Praavyo who has a seat, and takes only a safe class link", async () => {
  holds({ people: people(31) });
  const chain = { select: () => chain, populate: () => chain, lean: async () => [{ _id: "s31", name: "Sita", grade: "Grade 9", email: "sita@example.test" }] };
  Student.find.mockReturnValue(chain);
  expect((await listForAdmin()).people[30]).toMatchObject({ place: 31, hasSeat: false, name: "Sita", school: "", email: "sita@example.test" });
  await expect(saveClassLink("javascript:alert(1)")).rejects.toMatchObject({ status: 400 });
  await expect(saveClassLink("http://meet.example")).rejects.toMatchObject({ status: 400 });
  await saveClassLink(" https://meet.example/x ");
  expect(FreeTrainingList.updateOne.mock.calls[0][1]).toEqual({ $set: { classLink: "https://meet.example/x" } });
});

it("offers each person what they can do", () => {
  const free = { left: 5, seats: 30, mine: null };
  const show = (props) => draw(<TrainingAction phase="OPEN" place={free} {...props} />);
  expect(buttonOf(show({ role: "STUDENT" }), "Grab my free seat").disabled).toBe(false);
  expect(actions(show({ role: "STUDENT", place: { ...free, left: 0 } }))).toEqual(["Join the waiting list"]);
  expect(actions(show({ role: "STUDENT", phase: "SOON" }))).toEqual([]);
  expect(actions(show({ role: "TEACHER" }))).toEqual([]);
  expect(show({ role: "PARENT", language: "ne" })).toContain("तपाईंको बच्चाले");
  expect(linkTo(show({}), "Sign in as a student")).toBe("/student/login?next=free-training");
  expect(actions(show({ role: "STUDENT", place: { ...free, mine: { seat: 3 }, classLink: "https://meet.example/x" } }))).toEqual(["Open the class", "Give my seat back"]);
  expect(words(show({ role: "STUDENT", place: { ...free, mine: { waiting: 2 } } }))).toContain("number 2 on the waiting list");
  expect(words(show({ phase: "STARTED" }))).toBe("Registration is closed.");
});

describe("who came to the class", () => {
  afterEach(() => jest.useRealTimers());
  const on = (text) => jest.useFakeTimers({ now: nepal(text) });
  const id = (number) => String(number).padStart(24, "0");
  const chain = { select: () => chain, populate: () => chain, lean: async () => [] };

  it("is saved for a day of the class that has come, and only for students with a seat", async () => {
    Student.find.mockReturnValue(chain);
    holds({ people: Array.from({ length: 31 }, (_, i) => ({ student: id(i + 1) })) });
    on("2027-01-05T09:00:00");
    for (const day of ["2027-01-03", "2027-01-06", "2027-02-30", "x", undefined, { $gt: "" }]) await expect(saveAttendance({ day, came: [] })).rejects.toMatchObject({ status: 400 });
    await expect(saveAttendance({ day: "2027-01-04", came: [id(31)] })).rejects.toMatchObject({ status: 409 });
    await expect(saveAttendance({ day: "2027-01-04" })).rejects.toMatchObject({ status: 409 });
    await expect(saveAttendance()).rejects.toMatchObject({ status: 400 });
    expect(FreeTrainingList.updateOne).not.toHaveBeenCalled();
    await saveAttendance({ day: "2027-01-04", came: [id(1), id(1), id(30)] });
    expect(FreeTrainingList.updateOne.mock.calls[0][1]).toEqual({ $set: { "attendance.2027-01-04": [id(1), id(30)] } });
  });

  it("opens on the first day, and counts the days each student came", () => {
    const person = (number, hasSeat = true) => ({ id: id(number), name: `P${number}`, hasSeat });
    const list = { firstDay: "2027-01-04", today: "2027-01-05", attendance: { "2027-01-04": [id(1)], "2027-01-05": [id(1)] }, people: [person(1), person(2), person(3, false)] };
    const html = draw(<TrainingAttendance list={list} />);
    expect(words(html)).toMatch(/1 of 2 came.*P1 Came 2 of 2 days.*P2 Came 0 of 2 days/);
    expect(words(html)).not.toContain("P3");
    expect(buttonOf(html, "Save attendance").disabled).toBe(true);
    const before = draw(<TrainingAttendance list={{ ...list, today: "2027-01-03", attendance: {} }} />);
    expect(words(before)).toContain("Opens on the first day of the class");
    expect(actions(before)).toEqual([]);
  });
});
