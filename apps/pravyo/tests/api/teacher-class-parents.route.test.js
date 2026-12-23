// A teacher sees and messages only the parents of the class they are class teacher of.
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/teacherMemberships", () => ({ isActiveTeacherMember: jest.fn() }));
jest.mock("@pravyo/db/models/TeacherTeachingAssignment", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/messaging/parentMessaging", () => ({ appendMessage: jest.fn().mockResolvedValue({ _id: "m1" }), publishThreadRead: jest.fn(), TOPIC_CATALOGUE: [] }));
jest.mock("@/lib/messaging/mergeConversations", () => ({ mergeDuplicateConversations: jest.fn() }));
jest.mock("@/lib/notifications/parentNotifications", () => ({ createParentNotificationsForTargets: jest.fn().mockResolvedValue({}) }));
jest.mock("@/lib/notifications/service", () => ({ publishNotice: jest.fn(), resolveNoticeRecipients: jest.fn(), describeReachability: () => ({ key: "PHONE" }) }));
function mockModel() { return { __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), findById: jest.fn(), create: jest.fn(), countDocuments: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn() } }; }
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/Parent", () => mockModel());
jest.mock("@/models/ParentStudentLink", () => mockModel());
jest.mock("@/models/Conversation", () => mockModel());
jest.mock("@/models/Message", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/Notice", () => mockModel());
jest.mock("@/models/NoticeReceipt", () => mockModel());

import { getServerSession } from "next-auth";
import { isActiveTeacherMember } from "@pravyo/db/teacherMemberships";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import Student from "@/models/Student";
import Parent from "@/models/Parent";
import ParentStudentLink from "@/models/ParentStudentLink";
import Conversation from "@/models/Conversation";
import User from "@/models/User";
import Notice from "@/models/Notice";
import NoticeReceipt from "@/models/NoticeReceipt";
import { appendMessage } from "@/lib/messaging/parentMessaging";
import { resolveNoticeRecipients } from "@/lib/notifications/service";
import { GET as LIST } from "@/app/api/school/messages/route";
import { GET as PEOPLE } from "@/app/api/school/messages/people/route";
import { GET as THREAD, POST as REPLY } from "@/app/api/school/messages/[id]/route";
import { POST as SEND } from "@/app/api/school/guardians/message/route";
import { GET as DELIVERY, PATCH as RECORD } from "@/app/api/school/notices/[id]/delivery/route";

const SCHOOL = "aaaaaaaaaaaaaaaaaaaaaaa1";
const STUDENTS = [{ _id: "mine", name: "Asha", grade: "4", school: SCHOOL }, { _id: "other", name: "Bibek", grade: "Grade 7", school: SCHOOL }];
const LINKS = [{ _id: "l1", parent: "p1", student: "mine" }, { _id: "l2", parent: "p2", student: "other" }];
const PARENTS = [{ _id: "p1", name: "Mina", accessState: "ACTIVATED" }, { _id: "p2", name: "Hari", accessState: "ACTIVATED" }];

// Just enough of a query to prove what each filter lets through.
const fits = (row, query) => Object.entries(query).every(([key, want]) => {
  if (key === "$and") return want.every((part) => fits(row, part));
  if (!(key in row)) return true;
  if (want && typeof want === "object") return want.$in ? want.$in.includes(row[key]) : true;
  return row[key] === want;
});
const chain = (value) => {
  const query = { then: (ok, no) => Promise.resolve(value).then(ok, no) };
  for (const step of ["select", "sort", "skip", "limit", "populate", "lean"]) query[step] = () => query;
  return query;
};
const signIn = (role, classes = []) => {
  getServerSession.mockResolvedValue({ user: { id: role === "TEACHER" ? "t1" : SCHOOL, role, schoolId: SCHOOL } });
  TeacherTeachingAssignment.find.mockReturnValue(chain(classes.map((grade) => ({ grade }))));
};
const get = (path = "") => new Request(`http://localhost/api${path}`);
const send = (body) => SEND(new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ message: "Hello", ...body }) }));
const at = (id) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  jest.clearAllMocks();
  isActiveTeacherMember.mockResolvedValue(true);
  for (const [Model, rows] of [[Student, STUDENTS], [ParentStudentLink, LINKS], [Parent, PARENTS], [Conversation, []], [NoticeReceipt, []]]) {
    Model.find.mockImplementation((query) => chain(rows.filter((row) => fits(row, query))));
    Model.findOne.mockImplementation((query) => chain(rows.find((row) => fits(row, query)) || null));
  }
  Student.findById.mockImplementation((id) => chain(STUDENTS.find((row) => row._id === id)));
  Conversation.countDocuments.mockResolvedValue(0);
  Conversation.create.mockImplementation(async (row) => ({ _id: "c1", ...row }));
  User.findById.mockReturnValue(chain({ schoolName: "Green" }));
});

const names = async () => (await (await PEOPLE(get("?scope=ALL"))).json()).data.rows.map((row) => row.guardianName);

describe("a class teacher", () => {
  beforeEach(() => signIn("TEACHER", ["Grade 4"]));

  it("sees only the parents of their class, whatever the grade spelling", async () => {
    expect(await names()).toEqual(["Mina"]);
    const other = await (await PEOPLE(get("?scope=GRADE&grade=Grade%207"))).json();
    expect(other.data.rows).toEqual([]);
    expect(other.data.classGrades).toEqual(["Grade 4"]);
    await LIST(get());
    expect(Conversation.find.mock.calls.at(-1)[0].student).toEqual({ $in: ["mine"] });
  });

  it("cannot open or answer another class's conversation", async () => {
    Conversation.findOne.mockReturnValue(chain({ _id: "c2", school: SCHOOL, student: "other", participants: [] }));
    expect((await THREAD(get(), at("c2"))).status).toBe(404);
    expect((await REPLY(new Request("http://localhost", { method: "POST", body: JSON.stringify({ message: "Hi" }) }), at("c2"))).status).toBe(404);
    expect(appendMessage).not.toHaveBeenCalled();
    Conversation.findOne.mockReturnValue(chain({ _id: "c1", school: SCHOOL, student: "mine", participants: [] }));
    expect((await REPLY(new Request("http://localhost", { method: "POST", body: JSON.stringify({ message: "Hi" }) }), at("c1"))).status).toBe(201);
  });

  it("cannot message another class by any route", async () => {
    for (const body of [{ linkId: "l2" }, { linkIds: ["l2"] }, { studentIds: ["other"] }, { grade: "Grade 7" }]) {
      expect((await send(body)).status).toBe(404);
    }
    expect(appendMessage).not.toHaveBeenCalled();
    expect((await (await send({ scope: "ALL" })).json()).data.sent).toBe(1);
    expect((await (await send({ linkIds: ["l1", "l2"] })).json()).data.sent).toBe(1);
  });

  it("sees notice follow-up for their class only", async () => {
    Notice.findById.mockReturnValue(chain({ _id: "n1", school: SCHOOL, title: "Trip" }));
    resolveNoticeRecipients.mockResolvedValue(LINKS.map((link, i) => ({ link, student: STUDENTS[i], parent: { ...PARENTS[i], phone: "98" } })));
    const { data } = await (await DELIVERY(get(), at("n1"))).json();
    expect(data.followUp.map((row) => row.studentName)).toEqual(["Asha"]);
    const record = (studentId) => RECORD(new Request("http://localhost", { method: "PATCH", body: JSON.stringify({ action: "PAPER_DELIVERED", parentId: "p", studentId }) }), at("n1"));
    expect((await record("other")).status).toBe(404);
    expect((await record("mine")).status).toBe(200);
  });
});

it("gives nothing to a teacher without a class, or one who left", async () => {
  signIn("TEACHER", []);
  expect(await names()).toEqual([]);
  expect((await send({ scope: "ALL" })).status).toBe(404);
  signIn("TEACHER", ["Grade 4"]);
  isActiveTeacherMember.mockResolvedValue(false);
  expect(await names()).toEqual([]);
});

it("leaves the school's own view whole", async () => {
  signIn("SCHOOL_ADMIN");
  expect((await names()).sort()).toEqual(["Hari", "Mina"]);
  expect((await (await send({ scope: "ALL" })).json()).data.sent).toBe(2);
});
