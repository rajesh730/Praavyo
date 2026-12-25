// The school's long screens on a phone: what needs an answer first, one line
// of search and filters, and nothing that is empty.
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";
import useIsPhone from "@pravyo/ui/useIsPhone";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: { user: { id: "s1", role: "SCHOOL_ADMIN" } }, status: "authenticated" }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), usePathname: () => "/", useSearchParams: () => ({ get: () => null }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: () => ({ calendar: "BS" }) }));
jest.mock("@/lib/client/useRealtimeChannel", () => () => {});

import ListSearch from "@/components/shared/ListSearch";
import SchoolNoticeCenter from "@/components/school/SchoolNoticeCenter";
import { SentNoticeRow, sentTo } from "@/components/notices/SentNotice";
import { InquiryRow, inquiryFilters, inquiryTabs } from "@/components/school/InquiryRow";
import { FeedbackRow, feedbackFilters, feedbackTabs, matchingFeedback } from "@/components/feedback/FeedbackRow";
import PaginationControls from "@/components/shared/PaginationControls";
import { matchingStudents, talentStudents } from "@/lib/talent/schoolTalents";
import { TalentStudentRow } from "@/components/school/SchoolTalentDiscoveryManager";
import { CertificateRow } from "@/components/certificates/SchoolCertificates";
import { TransferRow, transferRow, transferTabs } from "@/components/dashboard/TransferRow";
import PublishingTable, { PlacementSwitch } from "@/components/school/PublishingTable";
import { audienceOptions, reachText } from "@/lib/messaging/messageAudience";
import AddedTalentRow from "@/components/admin/AddedTalentRow";
import ParticipantTable from "@/components/trainings/ParticipantTable";
import ExamAccessTable from "@/components/dashboard/ExamAccessTable";

const nothing = () => {};
const onPhone = () => useIsPhone.mockReturnValue(true);
afterEach(() => useIsPhone.mockReturnValue(false));

describe("search and filters over a list", () => {
  const grades = { name: "All grades", value: "", onChange: nothing, options: [["Grade 1", "Grade 1"], ["Grade 2", "Grade 2"]] };
  const bar = (patch) => draw(<ListSearch label="Search students" search="" onSearch={nothing} onClear={nothing} selects={[grades]} {...patch} />);

  it("keeps the filters behind one button on a phone, and in sight on a computer", () => {
    expect(bar()).toContain("<select");
    onPhone();
    expect(bar()).not.toContain("<select");
    expect(buttonOf(bar(), "Filters")).toBeDefined();
  });

  it("has a hint that fits beside the Filters button on a phone", () => {
    expect(bar()).toContain('placeholder="Search students"');
    onPhone();
    expect(bar()).toContain('aria-label="Search students" placeholder="Search"');
    expect(bar({ selects: [] })).toContain('placeholder="Search students"');
  });

  it("leaves out a filter with nothing to choose between, unless it is in use", () => {
    onPhone();
    expect(actions(bar({ selects: [{ ...grades, options: [["Grade 1", "Grade 1"]] }, false] }))).toEqual([]);
    expect(actions(bar({ selects: [{ ...grades, value: "Grade 1", options: [["Grade 1", "Grade 1"]] }] }))).toEqual(["Filters 1", "Clear"]);
  });

  it("keeps other fields, such as dates, behind the same button", () => {
    const dates = { children: <input aria-label="From" />, childrenInUse: 1 };
    expect(bar(dates)).toContain('aria-label="From"');
    onPhone();
    expect(bar(dates)).not.toContain('aria-label="From"');
    expect(actions(bar(dates))).toEqual(["Filters 1", "Clear"]);
    expect(actions(bar({ ...dates, childrenInUse: 0, selects: [] }))).toEqual(["Filters"]);
  });

  it("offers Clear only when there is something to clear", () => {
    expect(actions(bar())).toEqual([]);
    expect(actions(bar({ search: "sita" }))).toEqual(["Clear"]);
  });
});

describe("the notices a school sent", () => {
  const notice = (patch) => ({
    _id: "n1", title: "School closed on Friday", content: "The school is closed for Tihar.", type: "GENERAL", priority: "NORMAL", status: "PUBLISHED",
    publishedAt: "2026-12-20T09:00:00Z", targetAudience: { students: true, teachers: false, parents: true }, grades: [], targetStudents: [], ...patch,
  });
  const row = (patch, more) => draw(<SentNoticeRow notice={notice(patch)} open={false} onToggle={nothing} onEdit={nothing} onArchive={nothing} {...more} />);

  it("has the two parts of the screen in one row, without a second heading", () => {
    const html = draw(<SchoolNoticeCenter />);
    expect(actions(html).slice(0, 2)).toEqual(["School notices", "Received"]);
    expect(words(html)).not.toContain("Manage and publish notices");
    expect(words(html).match(/School notices/g)).toHaveLength(1);
  });

  it("says who got it, once and in plain words", () => {
    expect(sentTo(notice())).toBe("Students + Parents\u00a0· All grades");
    expect(sentTo(notice({ grades: ["Grade 1", "Grade 2", "Grade 3"] }))).toBe("Students + Parents\u00a0· Grades 1–3");
    expect(sentTo(notice({ targetStudents: [{ _id: "a", name: "Sita" }, { _id: "b", name: "Ram" }] }))).toBe("Students + Parents\u00a0· 2 chosen families");
    expect(words(row())).not.toContain("General");
    expect(words(row({ type: "HOLIDAY" }))).toContain("Holiday");
  });

  it("keeps what can be done with it behind one button", () => {
    expect(actions(row())).toEqual(["School closed on Friday The school is closed for Tihar.", ""]);
    expect(row()).toContain('aria-label="Options for School closed on Friday"');
  });

  it("marks a draft and an urgent one, and shows the chosen families when it is open", () => {
    expect(words(row({ status: "DRAFT", publishedAt: null, updatedAt: "2026-12-20T09:00:00Z" }))).toContain("Draft");
    expect(words(row({ priority: "URGENT" }))).toContain("Urgent");
    const chosen = { targetStudents: [{ _id: "a", name: "Sita Rai", grade: "Grade 1" }] };
    expect(words(row(chosen))).not.toContain("Sita Rai");
    expect(words(row(chosen, { open: true }))).toContain("Sita Rai (Grade 1)");
  });
});

describe("questions sent to the school", () => {
  const inquiry = (patch) => ({
    id: "i1", status: "READ", type: "GENERAL", source: "PRAAVYO", subject: "Bus route", message: "Does the bus come to Thimi?",
    name: "Ram Karki", phone: "9800000000", email: "ram@example.com", createdAt: "2026-12-20T09:00:00Z", ...patch,
  });
  const row = (patch, open = false) => draw(<ul><InquiryRow inquiry={inquiry(patch)} open={open} onToggle={nothing} onStatus={nothing} /></ul>);

  it("offers new and archived ones only when there are some", () => {
    expect(inquiryTabs({ NEW: 0, READ: 3, ARCHIVED: 0 })).toEqual([
      { key: "ALL", label: "Inbox", count: 3 }, { key: "NEW", label: "New", count: 0 }, { key: "ARCHIVED", label: "Archived", count: 0, outside: true },
    ]);
  });

  it("offers a filter only when both kinds are there", () => {
    const names = (sources, types) => inquiryFilters({ sources, types, source: "", type: "" }).filter(({ options }) => options.length > 1).map(({ name }) => name);
    expect(names({ WEBSITE: 2, PRAAVYO: 0 }, { GENERAL: 2, ADMISSION: 0 })).toEqual([]);
    expect(names({ WEBSITE: 2, PRAAVYO: 1 }, { GENERAL: 2, ADMISSION: 1 })).toEqual(["All sources", "All types"]);
  });

  it("is short until it is opened, then has the way to answer", () => {
    expect(words(row())).not.toContain("ram@example.com");
    expect(words(row())).not.toContain("Through Praavyo");
    const open = row({}, true);
    expect(linkTo(open, "Call 9800000000")).toBe("tel:9800000000");
    expect(linkTo(open, "Reply by email")).toContain("mailto:ram@example.com");
  });

  it("says that it is new, an admission or from the website", () => {
    const html = words(row({ status: "NEW", type: "ADMISSION", source: "WEBSITE", admission: { studentName: "Sita", grade: "Grade 1" } }));
    for (const text of ["New", "Admission", "Website"]) expect(html).toContain(text);
  });

  it("says that it is an admission once", () => {
    const html = words(row({ type: "ADMISSION", subject: "Admission: Sita Rai (Grade 1)", message: "", admission: { studentName: "Sita Rai", grade: "Grade 1" } }));
    expect(html.match(/Admission/g)).toHaveLength(1);
    expect(html).toContain("Sita Rai (Grade 1)");
  });
});

describe("feedback sent to the school", () => {
  const item = (patch) => ({
    id: "f1", submitterRole: "PARENT", submitterName: "Ram Karki", aboutStudentName: "Sita Karki", grade: "Grade 3", type: "SUGGESTION",
    title: "School bus", message: "Please add a stop at Thimi.", rating: 4, status: "NEW", createdAt: "2026-12-20T09:00:00Z", ...patch,
  });
  const row = (patch, open = false) => draw(<ul><FeedbackRow item={item(patch)} open={open} onToggle={nothing} onStatus={nothing} /></ul>);

  it("is a row like the inquiries: what, from whom, and one button", () => {
    const html = row();
    for (const text of ["School bus", "Please add a stop at Thimi.", "New", "Suggestion", "Ram Karki, parent of Sita Karki · Grade 3"]) expect(words(html)).toContain(text);
    expect(html).toContain('aria-label="4 of 5 stars"');
    expect(actions(html)).toEqual(["School bus Please add a stop at Thimi.", ""]);
    expect(words(row({ submitterRole: "TEACHER", aboutStudentName: "", grade: "" }))).toContain("Ram Karki, teacher");
    expect(words(row({ type: "GENERAL", rating: 0, status: "REVIEWED" }))).not.toMatch(/General|Reviewed|New/);
  });

  it("reads the same for Praavyo, where schools write too", () => {
    const school = { submitterRole: "SCHOOL_ADMIN", submitterName: "Himal Academy", schoolName: "Himal Academy", aboutStudentName: "", grade: "" };
    expect(words(row(school)).match(/Himal Academy/g)).toHaveLength(1);
    expect(words(row(school))).not.toContain("student");
    expect(feedbackFilters({ items: [item(school), item()], from: "", grade: "" })[0].options.map(([, text]) => text)).toEqual(["Schools", "Parents"]);
    // Older notes of students, from before these went to their school.
    const student = { submitterRole: "STUDENT", submitterName: "Ram Rai", schoolName: "Himal Academy", aboutStudentName: "", grade: "" };
    const forPraavyo = draw(<ul><FeedbackRow item={item(student)} showSchool open={false} onToggle={nothing} onStatus={nothing} /></ul>);
    expect(words(forPraavyo)).toContain("Ram Rai, student · Himal Academy");
    expect(words(row(student))).not.toContain("Himal Academy");
  });

  it("offers new, archived and a filter only when there are such", () => {
    const some = [item(), item({ id: "f2", status: "REVIEWED", submitterRole: "STUDENT" }), item({ id: "f3", status: "ARCHIVED" })];
    expect(feedbackTabs(some).map(({ key, count }) => [key, count])).toEqual([["ALL", 2], ["NEW", 1], ["ARCHIVED", 1]]);
    const names = (items) => feedbackFilters({ items, from: "", grade: "" }).map(({ name, options }) => [name, options.map(([, text]) => text)]);
    expect(names(some)).toEqual([["From everyone", ["Students", "Parents"]], ["All grades", ["Grade 3"]]]);
  });

  it("keeps what is archived out of the inbox, and finds by the start of a word", () => {
    const some = [item(), item({ id: "f2", status: "ARCHIVED" }), item({ id: "f3", title: "Library", submitterName: "Hari Rai", aboutStudentName: "" })];
    const found = (patch) => matchingFeedback(some, { tab: "ALL", from: "", grade: "", search: "", ...patch }).map(({ id }) => id);
    expect(found()).toEqual(["f1", "f3"]);
    expect(found({ tab: "ARCHIVED" })).toEqual(["f2"]);
    expect(found({ search: "lib" })).toEqual(["f3"]);
    expect(found({ search: "arki" })).toEqual([]);
  });
});

describe("the pages of a long list", () => {
  it("leaves nothing behind when there is one page", () => {
    expect(draw(<PaginationControls inCard currentPage={1} totalPages={1} onPageChange={nothing} />)).toBe("");
  });

  it("draws one line above itself, inside a card only", () => {
    const paging = (patch) => draw(<PaginationControls currentPage={1} totalPages={3} onPageChange={nothing} totalItems={41} start={1} end={20} {...patch} />);
    expect(paging({ inCard: true }).match(/border-t/g)).toHaveLength(1);
    expect(paging()).not.toContain("border-t");
    expect(words(paging())).toBe("1–20 of 41 Previous Next");
  });
});

describe("students and their talents", () => {
  const student = (name, patch = {}) => ({ id: name, name, grade: "Grade 5", profile: { categories: [], studentOptIn: false, schoolApproval: { status: "NONE" }, ...patch } });
  const singing = [{ category: "MUSIC", item: "Singing" }];
  const approved = { status: "APPROVED", studentPermissionConfirmed: true };
  const all = [student("Anu"), student("Bikash", { categories: singing, schoolApproval: approved }), student("Chandra", { categories: singing, studentOptIn: true }), student("Dev", { schoolApproval: approved })];

  it("lists those with a talent, the ones to approve first, and finds everyone by name", () => {
    expect(talentStudents(all, "").map(({ name }) => name)).toEqual(["Chandra", "Bikash", "Dev"]);
    expect(talentStudents(all, "anu").map(({ name }) => name)).toEqual(["Anu"]);
  });

  it("offers for an opportunity only approved students with that talent, in a grade it is for", () => {
    const opportunity = { category: "MUSIC", talent: "Singing", eligibleGrades: ["Grade 5"], registrations: [] };
    expect(matchingStudents(all, opportunity).map(({ name }) => name)).toEqual(["Bikash"]);
    expect(matchingStudents(all, { ...opportunity, eligibleGrades: ["Grade 8"] })).toEqual([]);
    expect(matchingStudents(all, { ...opportunity, eligibleGrades: [] })).toHaveLength(1);
  });

  it("has one action beside each student", () => {
    const row = (at) => actions(draw(<ul><TalentStudentRow student={all[at]} onApprove={nothing} onRemove={nothing} /></ul>));
    expect(row(2)).toEqual(["Approve"]);
    expect(row(1)).toEqual([""]); // Remove approval, behind the three dots
  });
});

describe("a certificate in the school's list", () => {
  const certificate = { _id: "c1", recipient: "Aarav Adhikari", grade: "Grade 1", placement: "WINNER", placementLabel: "Winner", sourceTitle: "Chess 2083", kind: "COMPETITION", yearLabel: "2083 BS", issuedAt: "2026-12-11T00:00:00Z", url: "/certificates/c1" };

  it("is one row that opens the certificate, without a second date", () => {
    const html = draw(<ul><CertificateRow certificate={certificate} /></ul>);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="/certificates/c1"');
    for (const text of ["Aarav Adhikari", "Winner", "Chess 2083"]) expect(words(html)).toContain(text);
    expect(words(html)).not.toContain("2083 BS");
    expect(words(html)).not.toContain("Competition ");
  });

  it("names a prize everywhere, and taking part only where there is room", () => {
    const badge = (patch) => /class="(badge[^"]*)"/.exec(draw(<ul><CertificateRow certificate={{ ...certificate, ...patch }} /></ul>))[1];
    expect(badge()).not.toContain("max-sm:hidden");
    expect(badge({ placement: "PARTICIPANT", placementLabel: "Participant" })).toContain("max-sm:hidden");
  });
});

describe("children who change school", () => {
  const transfer = (patch) => ({
    _id: "t1", fromSchool: { _id: "s1", name: "Our School" }, toSchool: { _id: "s2", name: "Tejaswee Pathshala" }, requestedByParent: { name: "Ram Karki" },
    student: { name: "Sita Karki", grade: "Grade 3", rollNumber: "4", iemisNumber: "1234" }, reason: "We are moving", status: "PENDING_RELEASE", updatedAt: "2026-12-20T09:00:00Z", ...patch,
  });
  const row = (kind, patch) => draw(<ul><TransferRow row={transferRow(transfer(patch), kind, "s1")} onApprove={nothing} onAdmit={nothing} onReject={nothing} onCancel={nothing} /></ul>);

  it("says who, where to and why, with the two answers", () => {
    const html = row("release");
    for (const text of ["Sita Karki", "Grade 3 · Roll 4 · IEMIS 1234", "Leaving for Tejaswee Pathshala", "Asked by Ram Karki, parent", "“We are moving”"]) expect(words(html)).toContain(text);
    expect(actions(html)).toEqual(["Approve", "Reject"]);
    expect(html).not.toContain("badge");
    const joining = row("admission", { fromSchool: { _id: "s2", name: "Tejaswee Pathshala" }, toSchool: { _id: "s1", name: "Our School" } });
    expect(words(joining)).toContain("Joining from Tejaswee Pathshala");
    expect(actions(joining)).toEqual(["Admit", "Reject"]);
  });

  it("says what one under way waits for, and keeps Cancel behind one button", () => {
    const html = row("released", { status: "PENDING_ADMISSION", transferCode: "AB12" });
    expect(words(html)).toContain("Waiting for Tejaswee Pathshala");
    expect(words(html)).toContain("Code AB12");
    expect(actions(html)).toEqual([""]);
    expect(words(row("released", { status: "RELEASED", toSchool: null }))).toContain("The family is choosing a school");
  });

  it("says how it ended, once and with the reason", () => {
    const html = row("history", { status: "REJECTED", decisionReason: "No seats left" });
    expect(words(html).match(/Rejected/g)).toHaveLength(1);
    expect(words(html)).toContain("No seats left");
    expect(actions(html)).toEqual([]);
    expect(words(row("history", { status: "COMPLETED", toSchool: null, requestedByParent: null, externalSchool: { name: "Kathmandu School" } }))).toMatch(/Leaving for Kathmandu School, not on Praavyo.*Completed/);
  });

  it("opens on what needs an answer", () => {
    expect(transferTabs({ action: [1], progress: [], history: [1, 2] }).map(({ key, label, count }) => [key, label, count]))
      .toEqual([["action", "Needs action", 1], ["progress", "In progress", 0], ["history", "Past", 2]]);
  });
});

describe("student writing the school shows or hides", () => {
  const writing = { id: "w1", title: "My village", submittedAt: "2026-12-20T09:00:00Z", authorStudent: { name: "Sita Rai", grade: "Grade 3" }, showOnSchoolWall: true };
  const table = () => draw(
    <PublishingTable rows={[writing]} onOpen={nothing} statusHeader="School wall" status2Header="Global wall"
      renderStatus={(row) => <PlacementSwitch on={row.showOnSchoolWall} label="School wall for My village" onToggle={nothing} />}
      renderStatus2={() => <PlacementSwitch on={false} label="Global wall for My village" onToggle={nothing} />} />,
  );

  it("names each switch on a phone, and does not say its state in words as well", () => {
    onPhone();
    const html = table();
    expect(html).not.toContain("<table");
    expect(words(html)).toContain("School wall Global wall");
    expect(words(html)).not.toMatch(/Shown|Not shown/);
    expect(html).toContain('aria-checked="true"');
  });

  it("is a table on a computer, with the state in words", () => {
    const html = table();
    expect(html).not.toContain("<ul");
    expect(words(html)).toMatch(/Shown.*Not shown/);
  });
});

describe("who gets a message", () => {
  it("is chosen when writing it: the school, one grade or chosen parents", () => {
    expect(audienceOptions({ isTeacher: false, reach: 139 }).map(({ label }) => label)).toEqual(["Whole school (139 parents)", "One grade", "Choose parents"]);
    expect(audienceOptions({ isTeacher: true, reach: 1 }).map(({ label }) => label)).toEqual(["My class (1 parent)", "Choose parents"]);
    expect(audienceOptions({ isTeacher: false, reach: 0 })[0].disabled).toBe(true);
    // A search, or more parents than the list holds: the number would be wrong.
    expect(audienceOptions({ isTeacher: false, reach: null })[0]).toMatchObject({ label: "Whole school", disabled: false });
  });

  it("names exactly who the button reaches", () => {
    expect(reachText({ scope: "GRADE", grade: "", reach: 139 })).toBe("");
    expect(reachText({ scope: "GRADE", grade: "Grade 3", reach: 14 })).toBe("14 parents of Grade 3");
    expect(reachText({ scope: "GRADE", grade: "Grade 3", reach: null })).toBe("all parents of Grade 3");
    expect(reachText({ scope: "CHOOSE", picked: 1 })).toBe("1 parent");
    expect(reachText({ scope: "CHOOSE", picked: 0 })).toBe("");
  });
});

describe("talents added by organisers", () => {
  const row = (patch) => draw(<ul><AddedTalentRow onStatus={nothing} talent={{
    id: "t1", label: "Sarangi", categoryLabel: "Music", addedBy: "Music Club", createdAt: "2026-12-20T09:00:00Z", studentProfiles: 3, opportunities: 1, status: "ACTIVE", ...patch,
  }} /></ul>);

  it("is one row: what it is, who added it and who uses it", () => {
    expect(words(row())).toMatch(/^Sarangi Music · Added by Music Club .*3 students · 1 opportunity Hide$/);
    expect(words(row({ studentProfiles: 0, opportunities: 0 }))).toContain("Not used yet");
    expect(words(row({ studentProfiles: 0 }))).not.toContain("0 students");
  });

  it("says only that one is hidden, and brings it back", () => {
    expect(words(row())).not.toContain("In lists");
    expect(words(row({ status: "HIDDEN" }))).toContain("Hidden");
    expect(actions(row({ status: "HIDDEN" }))).toEqual(["Restore"]);
  });
});

describe("the people a school sent to a training", () => {
  const people = (count, patch) => Array.from({ length: count }, (_, at) => ({ id: `p${at}`, name: `Student ${at}`, grade: "Grade 5", section: "", attendance: "", ...patch }));
  const list = (participants, more) => draw(<ParticipantTable participants={participants} {...more} />);

  it("is one line each, without filters for a few people or a mark that nobody has yet", () => {
    const html = list(people(3));
    expect(html).not.toContain("<input");
    expect(words(html)).toBe("Student 0 Grade 5 Student 1 Grade 5 Student 2 Grade 5");
  });

  it("has who came and who did not as tabs", () => {
    const html = list([...people(2, { attendance: "PRESENT" }), ...people(1, { attendance: "ABSENT" })].map((row, at) => ({ ...row, id: `q${at}` })));
    expect(actions(html)).toEqual(["All 3", "Present 2", "Absent 1"]);
  });

  it("opens a certificate from the person's own line", () => {
    const html = list(people(2, { attendance: "PRESENT" }), { certificates: [{ personId: "p1", url: "/certificates/c1" }] });
    expect(linkTo(html, "Certificate")).toBe("/certificates/c1");
    expect(actions(html)).toEqual(["Certificate"]);
  });

  it("offers a search for a long list and shows it in parts", () => {
    const html = list(people(30));
    expect(html).toContain('placeholder="Search students"');
    expect(html.match(/<li\b/g)).toHaveLength(20);
    expect(actions(html)).toEqual(["Show 10 more"]);
    expect(list(people(30), { teachers: true })).toContain('placeholder="Search teachers"');
  });
});

describe("the exams a teacher may enter marks for", () => {
  const html = () => draw(<ExamAccessTable
    exams={[{ id: "e1", name: "First Terminal" }, { id: "e2", name: "Board Exam", grade: "Grade 1" }]}
    rows={[{ grade: "Grade 3", subject: "MATH", title: "Mathematics", teaches: true }]}
    granted={new Set(["e1|Grade 3|MATH"])} onToggle={nothing} />);

  it("names each exam beside its box on a phone, and leaves out one of another grade", () => {
    expect(html()).toContain('data-label="First Terminal"');
    expect(html()).toMatch(/<td[^>]*class="[^"]*max-md:hidden[^"]*"[^>]*>—/);
    expect(html().match(/type="checkbox"/g)).toHaveLength(1);
  });
});
