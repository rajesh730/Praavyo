// A training in the school's list: what it is, and the one step that is due.
import { TrainingCard } from "@/components/trainings/SchoolTrainings";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));

const nothing = () => {};
const training = (patch) => ({
  id: "t1", title: "Robotics basics", audience: "STUDENTS", host: { name: "Praavyo" }, description: "Build a small robot.",
  duration: "3 days", grades: ["Grade 7", "Grade 8", "Grade 9"], registrationOpen: true, registration: null, ...patch,
});
const registration = (patch) => ({ status: "REGISTERED", participantCount: 12, presentCount: 0, absentCount: 0, participants: [], certificates: [], ...patch });
const card = (item) => draw(<TrainingCard training={item} calendar="BS" onRegister={nothing} onAttendance={nothing} />);

it("says the grades in short", () => {
  const text = words(card(training()));
  expect(text).toContain("Grades 7–9");
  expect(text).not.toContain("Grade 7, Grade 8");
});

it("names every step in full while it is going on", () => {
  const html = card(training({ registration: registration() }));
  expect(words(html)).toContain("Registered Attendance Certificates");
  expect(html).not.toContain("truncate");
  expect(html).toMatch(/is-now[^>]*>Attendance/);
});

it("shows no steps once the certificates are out", () => {
  const html = card(training({ registration: registration({ status: "COMPLETED", presentCount: 11, absentCount: 1, certificates: [{ id: "c1" }] }) }));
  expect(html).not.toContain('class="steps');
  expect(words(html)).toContain("1 certificate issued");
  expect(actions(html)).toContain("Print all");
});
