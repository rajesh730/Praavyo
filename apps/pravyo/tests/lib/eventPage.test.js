// An event's own page: its results, notices and rounds as short rows that fit a phone.
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/", useSearchParams: () => ({ get: () => null }) }));

import { resultRows } from "@/lib/events/resultRows";
import { EventResultList, certificateOptions } from "@/components/events/EventResultList";
import { EventNoticeRow } from "@/components/events/EventNoticeManager";
import { RoundEntry, RoundTabs } from "@/components/events/RoundsTab";
import EventInfoHeader from "@/components/events/EventInfoHeader";
import EventOverviewTab from "@/components/events/EventOverviewTab";
import ManagementTabs from "@/components/events/ManagementTabs";
import { EventCertificateRow } from "@/components/events/StudentEventCertificatesPanel";
import EmptyState from "@/components/shared/EmptyState";
import { canChangeEvent, studentsToPick } from "@/lib/events/eventPage";
import { NOTICE_TYPE_NAMES } from "@/lib/events/eventNoticeTypes";

const nothing = () => {};
const school = (schoolName) => ({ _id: schoolName, schoolName });
const entry = (id, name, finalStatus, patch) => ({
  studentId: id, student: { _id: id, name }, school: school("Hill School"), finalStatus, highestRoundReached: 2, resultId: `r-${id}`,
  certificateRecipientName: name, certificateIssuedAt: "2026-12-01T00:00:00.000Z", ...patch,
});
const individual = [
  entry("s1", "Asha Rai", "PARTICIPANT", { highestRoundReached: 1 }),
  entry("s2", "Bimal Rai", "RUNNER_UP"),
  entry("s3", "Chandra Rai", "WINNER"),
  entry("s4", "Dipa Rai", "SELECTED"),
];

const days = (count) => new Date(Date.now() + count * 86400000).toISOString();
const open = {
  _id: "e1", title: "Badminton under 20", status: "APPROVED", lifecycleStatus: "ACTIVE", eventScope: "SCHOOL", eventWorkflowStatus: "OPEN_FOR_REGISTRATION",
  date: days(20), registrationDeadline: days(10), eligibleGrades: ["Grade 4"], eventType: "SPORTS_EVENT", description: "Singles and doubles.", createdAt: days(-3),
};
const over = { ...open, date: days(-9), registrationDeadline: days(-12), eventWorkflowStatus: "RESULTS_PUBLISHED", resultsPublished: true };
const joined = ["Asha Rai", "Bimal Rai"].map((name, at) => ({ _id: `p${at}`, status: "APPROVED", student: { _id: `s${at}`, name, grade: "Grade 4" }, school: { _id: "h1", schoolName: "Hill School" } }));

describe("the top of an event's page", () => {
  const header = (patch, props) => draw(<EventInfoHeader event={{ ...open, ...patch }} capacityInfo={{ filled: 2, total: null, pending: 0, schoolCount: 0 }} {...props} />);

  it("says what kind of event it is, and leaves out a last day that nobody set", () => {
    expect(words(header())).toMatch(/Sports event/);
    expect(words(header({ eventType: "COMPETITION" }))).not.toMatch(/Competition/);
    expect(words(header())).toMatch(/Last day to join/);
    expect(words(header({ registrationDeadline: null }))).not.toMatch(/last day/i);
  });

  it("counts the schools of an event that many schools join", () => {
    expect(words(header({ eventScope: "PLATFORM" }, { capacityInfo: { filled: 12, total: null, schoolCount: 3 } }))).toMatch(/12 students 3 schools/);
    expect(words(header({}, { capacityInfo: { filled: 12, total: null, schoolCount: 1 } }))).not.toMatch(/1 school/);
  });

  it("keeps Edit and Archive behind one button, for who runs it, until it is over", () => {
    expect(header({}, { canChange: true, onEdit: nothing, onArchive: nothing })).toContain('aria-label="More for Badminton under 20"');
    expect(header({}, { onEdit: nothing, onArchive: nothing })).not.toContain("More for");
    expect(canChangeEvent(open, "SCHOOL_ADMIN")).toBe(true);
    expect(canChangeEvent(open, "TEACHER")).toBe(true);
    expect(canChangeEvent(open, "STUDENT")).toBe(false);
    expect(canChangeEvent(over, "SCHOOL_ADMIN")).toBe(false);
    expect(canChangeEvent({ ...open, eventScope: "PLATFORM" }, "SCHOOL_ADMIN")).toBe(false);
    expect(canChangeEvent({ ...open, eventScope: "PLATFORM" }, "ORGANIZER")).toBe(true);
  });
});

describe("the first tab of an event", () => {
  it("tells how far it is, not what the top of the page already says", () => {
    const text = words(draw(<EventOverviewTab event={over} requests={{}} roundsSummary={{ total: 3, completed: 3 }} certificatesIssued={6} />));
    expect(text).toMatch(/Singles and doubles\./);
    expect(text).toMatch(/Rounds 3 of 3 finished/);
    expect(text).toMatch(/Results published 6 certificates given/);
    expect(text).not.toMatch(/Event Details|Event Type|Created On|Organized By/i);
  });
});

describe("the students of an event", () => {
  const tab = (event, role, requests = { APPROVED: joined }) => draw(
    <ManagementTabs requests={requests} capacityInfo={{ filled: 2, schoolCount: 0 }} event={event} currentUserRole={role} activeTab="registrations" setActiveTab={nothing} />,
  );

  it("are picked by the school while the event is open", () => {
    expect(tab(open, "SCHOOL_ADMIN")).toContain('aria-label="Search a student"');
  });

  it("are only the ones who joined once the event is over, with nothing to tick or save", () => {
    const html = tab(over, "SCHOOL_ADMIN");
    expect(words(html)).toMatch(/Asha Rai Grade 4.*Bimal Rai Grade 4/);
    expect(html).not.toMatch(/checkbox|Search a student/);
    expect(words(html)).not.toMatch(/Save|Hill School/);
    expect(words(tab(over, "SCHOOL_ADMIN", {}))).toMatch(/Nobody joined/);
  });

  it("says why the list cannot change while the event is still going on", () => {
    expect(words(tab({ ...open, registrationDeadline: days(-1) }, "SCHOOL_ADMIN"))).toMatch(/Joining is closed, so this list cannot change\./);
    expect(words(tab(over, "SCHOOL_ADMIN"))).not.toMatch(/cannot change/);
  });

  it("are read by a teacher, whom the server does not let add any", () => {
    const html = tab(open, "TEACHER");
    expect(html).not.toMatch(/checkbox|Search a student/);
    expect(words(html)).toMatch(/Your school adds the students\./);
  });

  it("stay where they are while the school ticks them, those who joined first", () => {
    const students = [
      { _id: "s1", name: "Asha", grade: "Grade 4" }, { _id: "s2", name: "Bimal", grade: "Grade 4" }, { _id: "s3", name: "Chandra", grade: "Grade 4" }, { _id: "s4", name: "Dipa", grade: "Grade 9" },
    ];
    const names = (filters) => studentsToPick({ event: open, students, requests: [{ student: { _id: "s3" }, status: "APPROVED" }], ...filters }).map(({ name }) => name);
    expect(names()).toEqual(["Chandra", "Asha", "Bimal"]);
    expect(names({ search: "bim" })).toEqual(["Bimal"]);
    expect(names({ show: "REGISTERED" })).toEqual(["Chandra"]);
    expect(names({ show: "UNREGISTERED" })).toEqual(["Asha", "Bimal"]);
  });
});

describe("the results of an event, as rows", () => {
  it("puts the winner first, and those who took part last", () => {
    expect(resultRows({ participants: individual }).map(({ name, place }) => [name, place])).toEqual([
      ["Chandra Rai", "WINNER"], ["Bimal Rai", "RUNNER_UP"], ["Dipa Rai", "FINALIST"], ["Asha Rai", "PARTICIPANT"],
    ]);
  });

  it("keeps the members of a team with their team", () => {
    const [team] = resultRows({
      participants: [{ teamKey: "t1", teamName: "Lions", school: school("Hill School"), finalStatus: "WINNER", resultId: "r1" }],
      results: [
        { _id: "r1", recipientType: "TEAM", teamName: "Lions" },
        { _id: "m1", parentAchievement: { _id: "r1" }, student: { name: "Asha Rai" }, certificateRecipientName: "Asha Rai", certificateIssuedAt: "2026-12-01" },
        { _id: "m2", parentAchievement: "r1", student: { name: "Bimal Rai" }, certificateIssuedAt: "2026-12-01" },
      ],
    });
    expect(team.name).toBe("Lions");
    expect(team.members.map(({ id, name }) => [id, name])).toEqual([["m1", "Asha Rai"], ["m2", "Bimal Rai"]]);
  });
});

describe("the results screen", () => {
  const list = (participants, props) => draw(
    <EventResultList rows={resultRows({ participants })} published canEdit onEditName={nothing} onChangeStatus={nothing} {...props} />,
  );

  it("shows every student once: name, place and round, and one button for the rest", () => {
    const html = list(individual);
    expect(html.match(/Chandra Rai/g).length).toBeLessThanOrEqual(3); // the row, and the two names of its menu button
    expect(words(html)).toMatch(/Chandra Rai Winner/);
    expect(words(html)).toMatch(/Asha Rai Took part · Round 1/);
    expect(html).not.toContain("<table");
    expect(words(html)).not.toMatch(/Certificate Name|Highest Round|Draft|Issued/);
    expect(linkTo(html, "Chandra Rai")).toBe("/certificates/r-s3?preview=1");
  });

  it("names the school only when there is more than one", () => {
    expect(words(list(individual))).not.toMatch(/Hill School/);
    expect(words(list([...individual, entry("s5", "Esha Rai", "PARTICIPANT", { school: school("Lake School") })]))).toMatch(/Hill School/);
  });

  it("says when a certificate was taken back, or carries another name", () => {
    expect(words(list([entry("s1", "Asha Rai", "WINNER", { certificateRevokedAt: "2026-12-02", certificateRevokedReason: "Wrong student" })]))).toMatch(/Revoked: Wrong student/);
    expect(words(list([entry("s1", "Asha Rai", "WINNER", { certificateRecipientName: "Asha Kumari Rai" })]))).toMatch(/On the certificate: Asha Kumari Rai/);
  });

  it("offers for a certificate only what can be done with it", () => {
    const names = (certificate, canEdit = true) => certificateOptions(certificate, { canEdit }).filter(Boolean).map(({ label }) => label);
    const issued = { id: "r1", issued: true, revoked: false };
    expect(names(issued)).toEqual(["View certificate", "Download", "Change the name", "Give a new code", "Revoke certificate"]);
    expect(names(issued, false)).toEqual(["View certificate", "Download"]);
    expect(names({ id: "r1", issued: false, revoked: false })).toEqual(["View certificate", "Change the name"]);
    expect(names({ id: "r1", issued: true, revoked: true })).not.toContain("Revoke certificate");
    expect(names({ id: null })).toEqual([]);
  });
});

describe("an event's notices", () => {
  const notice = { _id: "n1", title: "Bring your own racket", message: "Practice starts at 9.", type: "ROUND_INSTRUCTIONS", status: "PUBLISHED", publishedAt: "2026-12-01T00:00:00.000Z" };
  const row = (patch, props) => draw(<EventNoticeRow notice={{ ...notice, ...patch }} open={false} onToggle={nothing} onEdit={nothing} onRemove={nothing} {...props} />);

  it("is one row that opens on a tap, with its kind in plain words", () => {
    const html = row({});
    expect(words(html)).toMatch(/Bring your own racket Practice starts at 9\./);
    expect(words(html)).toMatch(/Round instructions/);
    expect(words(html)).not.toMatch(/ROUND|Public|Published|Preview/);
    expect(html).toContain('aria-expanded="false"');
  });

  it("marks only a draft, and gives a reader nothing to change", () => {
    expect(words(row({ status: "DRAFT", publishedAt: null }))).toMatch(/Draft/);
    expect(actions(row({}, { readOnly: true }))).toHaveLength(1);
  });

  it("has plain words for every kind", () => {
    Object.values(NOTICE_TYPE_NAMES).forEach((name) => expect(name).toMatch(/^[A-Z][a-z ]+$/));
  });
});

describe("marking a round", () => {
  const student = { _id: "p1", student: { _id: "s1", name: "Asha Rai", grade: "Grade 4" }, school: school("Hill School"), status: "NOT_ATTEMPTED" };
  const row = (patch, props) => draw(<ul><RoundEntry entry={{ ...student, ...patch }} onMark={nothing} {...props} /></ul>);

  it("has the two everyday answers as buttons and the rare ones behind More", () => {
    const html = row({});
    expect(actions(html)).toEqual(["Selected", "Took part", ""]);
    expect(html).toContain('aria-label="More for Asha Rai"');
    expect(html).not.toContain('aria-pressed="true"');
  });

  it("says when one of the rare answers was given", () => {
    expect(words(row({ status: "DISQUALIFIED", updatedBy: "u1" }))).toMatch(/Disqualified/);
    expect(words(row({ updatedBy: "u1" }))).toMatch(/Did not attempt/);
    expect(words(row({}))).not.toMatch(/Did not attempt/);
  });

  it("asks for a place in the final with one choice, not seven buttons", () => {
    const html = row({ status: "WINNER", updatedBy: "u1" }, { final: true });
    expect(html).toMatch(/<select[^>]*aria-label="Place for Asha Rai"/);
    expect(html).toMatch(/<option[^>]*selected=""[^>]*>Winner</);
    expect(actions(html)).toEqual([]);
  });

  it("names the school only when several take part", () => {
    expect(words(row({}))).not.toMatch(/Hill School/);
    expect(words(row({}, { showSchool: true }))).toMatch(/Grade 4 · Hill School/);
  });

  it("only shows the answer to someone who cannot mark", () => {
    expect(actions(row({ status: "SELECTED", updatedBy: "u1" }, { readOnly: true }))).toEqual([]);
    expect(words(row({}, { readOnly: true }))).toMatch(/Not decided yet/);
    expect(buttonOf(row({}, { readOnly: true }), "Selected")).toBeUndefined();
  });
});

describe("the rounds of an event", () => {
  const rounds = [
    { _id: "r1", roundNumber: 1, title: "Round 1", status: "SHORTLIST_PUBLISHED", participants: [{}, {}, {}] },
    { _id: "r2", roundNumber: 2, title: "Final", roundType: "FINAL", status: "COMPLETED", participants: [{}, {}] },
  ];

  it("are one row of tabs, each with how many are in it", () => {
    const html = draw(<RoundTabs rounds={rounds} selected="r2" onSelect={nothing} />);
    expect(actions(html)).toEqual(["Round 1 3", "Final 2"]);
    expect(html).toMatch(/aria-selected="true"[^>]*>[^<]*(<svg.*?<\/svg>)?\s*Final/s);
    expect(words(html)).not.toMatch(/shortlist|completed|selected/i);
  });
});

describe("a student's own result", () => {
  it("is one row: the place, the date, and the certificate to open or keep", () => {
    const html = draw(<ul><EventCertificateRow certificate={{ _id: "c1", placement: "WINNER", certificateRecipientName: "Asha Rai", certificateIssuedAt: "2026-12-01", certificateUrl: "/certificates/c1", certificateCode: "PRV-1" }} /></ul>);
    expect(words(html)).toMatch(/Winner/);
    expect(actions(html)).toEqual(["View certificate", "Download"]);
    expect(linkTo(html, "View certificate")).toBe("/certificates/c1");
    expect(html).not.toMatch(/class="card/);
  });
});

describe("a screen with nothing on it", () => {
  it("says only that, unless there is something to do about it", () => {
    expect(words(draw(<EmptyState title="No events here" />))).toBe("No events here");
    expect(words(draw(<EmptyState title="No events here" description="Clear the search." />))).toBe("No events here Clear the search.");
  });
});
