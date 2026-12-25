/** Trainings as Praavyo and an organisation run them: the list, one training, and its schools. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "ORGANIZER", calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn(), warning: jest.fn() }) }));

import AdminTrainingsManager from "@/components/trainings/AdminTrainingsManager";
import { TrainingHead, TrainingSchools } from "@/components/trainings/TrainingDetail";
import TrainingRow from "@/components/trainings/TrainingRow";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

const nothing = () => {};
const training = (patch) => ({
  id: "t1", title: "Canva 5-Day Training", audience: "STUDENTS", grades: ["Grade 6", "Grade 7", "Grade 8"], duration: "5 days", description: "Make posters.",
  status: "PUBLISHED", host: { name: "Praavyo", isOrganizer: false }, targeting: null, reviewReason: "", registrationDeadline: null,
  schoolCount: 0, participantCount: 0, presentCount: 0, completedCount: 0, awaitingCount: 0, ...patch,
});
const mine = { name: "Himal Arts Club", isOrganizer: true };
const school = (patch) => ({ id: "r1", schoolName: "Himal Academy", status: "REGISTERED", participantCount: 12, presentCount: 0, absentCount: 0, wholeGrades: [], participants: [], certificates: [], trainingDate: null, returnReason: "", ...patch });

describe("a row of the list", () => {
  const row = (patch, props) => draw(<TrainingRow training={training(patch)} onOpen={nothing} {...props} />);
  const text = (patch, props) => words(row(patch, props));

  it("gives the name first, and only what is known", () => {
    expect(text()).toBe("Canva 5-Day Training Registration open Students, Grades 6–8 · 5 days");
  });

  it("says how far it is without zeros", () => {
    expect(text({ schoolCount: 2, participantCount: 45 })).toMatch(/2 schools · 45 students$/);
    expect(text({ audience: "TEACHERS", grades: [], schoolCount: 1, participantCount: 1, presentCount: 1, completedCount: 1 })).toMatch(/1 school · 1 teacher · 1 present · 1 school certified$/);
  });

  it("says when schools wait for certificates", () => {
    expect(text({ schoolCount: 3, participantCount: 45, awaitingCount: 2 })).toContain("2 schools wait for certificates");
  });

  it("says what Praavyo asks, not that it was refused", () => {
    const sentBack = text({ status: "REJECTED", host: mine, reviewReason: "Please add the topics." });
    expect(sentBack).toContain("Sent back");
    expect(sentBack).toContain("Praavyo asks: Please add the topics.");
    expect(text({ status: "PENDING", host: mine })).toBe("Canva 5-Day Training Waiting for Praavyo Students, Grades 6–8 · 5 days");
  });

  it("names the organisation only for Praavyo", () => {
    expect(text({ host: mine }, { showHost: true })).toContain("By Himal Arts Club");
    expect(text({ host: mine })).not.toContain("Himal Arts Club");
    expect(text({}, { showHost: true })).not.toContain("By Praavyo");
  });
});

describe("one training", () => {
  const head = (patch, props) => draw(<TrainingHead training={training(patch)} calendar="AD" onEdit={nothing} onAsk={nothing} onReopen={nothing} {...props} />);
  /** The one button in sight; the rest is behind "More". */
  const main = (patch, props) => actions(head(patch, props)).filter((name) => name && name !== "Read more");

  it("shows the one step that is next", () => {
    expect(main({ status: "DRAFT" })).toEqual(["Publish"]);
    expect(main({ status: "PUBLISHED" })).toEqual(["Close registration"]);
    expect(main({ status: "CLOSED" })).toEqual(["Reopen registration"]);
    expect(main({ status: "REJECTED", host: mine }, { organizer: true })).toEqual(["Correct and send again"]);
    expect(main({ status: "PENDING", host: mine }, { organizer: true })).toEqual(["Edit"]);
  });

  it("says who it is for in short, and what Praavyo asks", () => {
    expect(words(head())).toContain("Students, Grades 6–8 · 5 days");
    expect(words(head({ status: "REJECTED", host: mine, reviewReason: "Please add the topics." }, { organizer: true }))).toContain("Praavyo asks: Please add the topics.");
    expect(words(head({ status: "PENDING", host: mine }, { organizer: true }))).toContain("Schools hear about it once Praavyo approves.");
  });

  it("does not let a long text push the schools off the screen", () => {
    expect(head({ description: "Make posters. ".repeat(40) })).toContain("Read more");
    expect(head()).not.toContain("Read more");
  });
});

describe("its schools", () => {
  const list = (rows, patch) => draw(<TrainingSchools training={training(patch)} registrations={rows} calendar="AD" busy="" onAsk={nothing} onRemind={nothing} />);

  it("counts everything in one line, without zeros", () => {
    expect(words(list([school()]))).toMatch(/^1 school · 12 students /);
    expect(words(list([school({ status: "COMPLETED", presentCount: 10, absentCount: 2, certificates: [{ id: "c1" }, { id: "c2" }] })]))).toMatch(/^1 school · 12 students · 10 present · 2 certificates /);
  });

  it("names whole grades as a range", () => {
    expect(words(list([school({ wholeGrades: ["Grade 6", "Grade 7", "Grade 8"] })]))).toContain("whole of Grades 6–8");
  });

  it("offers one button for the step that is due", () => {
    expect(actions(list([school()]))).toContain("Remind school");
    const received = list([school({ status: "SUBMITTED", presentCount: 10, absentCount: 2 })]);
    expect(buttonOf(received, "Issue 10 certificates")).toBeDefined();
    expect(words(received)).toContain("10 present · 2 absent");
    expect(actions(list([school({ status: "COMPLETED", presentCount: 1, certificates: [{ id: "c1" }] })]))).toContain("Print all");
  });

  it("has no certificate to issue when nobody was present", () => {
    const html = list([school({ status: "SUBMITTED", absentCount: 12 })]);
    expect(actions(html).join()).not.toContain("Issue");
    expect(words(html)).toContain("12 absent");
  });

  it("hides empty tabs, and offers a search only for a long list", () => {
    expect(list([school()])).not.toContain('role="tab"');
    const two = list([school(), school({ id: "r2", status: "SUBMITTED", presentCount: 3 })]);
    expect(two).toContain('role="tab"');
    expect(words(two)).not.toContain("Certificates issued");
    expect(two).not.toContain('type="search"');
    expect(list(Array.from({ length: 11 }, (_, index) => school({ id: `r${index}`, schoolName: `School ${index}` })))).toContain('type="search"');
  });

  it("says what comes first when no school is there yet", () => {
    expect(words(list([]))).toBe("No school has registered yet");
    expect(words(list([], { status: "DRAFT" }))).toBe("Publish it to let schools register");
  });
});

it("starts with its name and New training on one line, without a hint", () => {
  const organizer = draw(<AdminTrainingsManager variant="organizer" />);
  expect(words(/<h1.*?<\/h1>/s.exec(organizer)[0])).toBe("Trainings");
  expect(actions(organizer)).toEqual(["New training"]);
  expect(words(organizer)).not.toContain("Praavyo approves each training");
});
