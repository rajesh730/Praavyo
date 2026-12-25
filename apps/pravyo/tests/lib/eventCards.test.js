// Events in a list: one short card and one row of tabs, for every user.
import { actions, buttonOf, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "authenticated" }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/", useSearchParams: () => ({ get: () => null }) }));
jest.mock("@/lib/client/useRealtimeChannel", () => () => {});

import { usefulTabs } from "@pravyo/ui/listTabs";
import EventFilterBar from "@/components/events/EventFilterBar";
import { eventBadge } from "@/lib/events/eventBadge";
import { StudentEventCard } from "@/components/events/StudentEventsManager";
import { OwnedEventCard, ownedEventOptions } from "@/components/events/SchoolOwnedEventsManager";
import { InvitedEventCard } from "@/components/events/PlatformEventsManager";
import { TeacherEventCard, statusKey } from "@/components/teacher/TeacherEventOperations";
import AdminEventCard from "@/app/admin/dashboard/EventCard";
import EventInfoHeader from "@/components/events/EventInfoHeader";
import EventManagersPanel from "@/components/events/EventManagersPanel";
import ManagementTabs from "@/components/events/ManagementTabs";

const days = (count) => new Date(Date.now() + count * 86400000).toISOString();
const event = (patch) => ({
  _id: "e1", title: "Badminton under 20", description: "Singles and doubles.", status: "APPROVED", lifecycleStatus: "ACTIVE",
  eventWorkflowStatus: "OPEN_FOR_REGISTRATION", date: days(20), registrationDeadline: days(10), startTime: "10:00", location: "School ground",
  eligibleGrades: ["Grade 1", "Grade 2", "Grade 3"], eventType: "SPORTS_EVENT", ...patch,
});
const finished = { date: days(-9), registrationDeadline: days(-12), eventWorkflowStatus: "RESULTS_PUBLISHED", resultsPublished: true };
const nothing = () => {};

describe("the tabs above a list", () => {
  const tabs = (...counts) => ["ALL", "OPEN", "DONE"].map((key, at) => ({ key, label: key, count: counts[at] }));
  const offered = (...given) => usefulTabs(...given).map(({ key }) => key);

  it("offers only the kinds that are there", () => {
    expect(offered(tabs(5, 2, 0), "ALL")).toEqual(["ALL", "OPEN"]);
  });

  it("goes away when there is nothing to choose between", () => {
    expect(offered(tabs(3, 0, 3), "ALL")).toEqual([]);
    expect(offered(tabs(0, 0, 0), "ALL")).toEqual([]);
    expect(offered([{ key: "TODO", count: 0 }, { key: "OLD", count: 0 }], "TODO")).toEqual([]);
  });

  it("never hides the one that is open, or one that All leaves out", () => {
    expect(offered(tabs(3, 0, 1), "OPEN")).toEqual(["ALL", "OPEN", "DONE"]);
    expect(offered([...tabs(2, 0, 0), { key: "OLD", count: 2, outside: true }], "ALL")).toEqual(["ALL", "OLD"]);
  });
});

describe("the search and filters", () => {
  const bar = (patch) => draw(
    <EventFilterBar tabs={[{ key: "ALL", label: "All", count: 9 }]} activeFilter="ALL" search="" typeFilter="" gradeFilter="" typeOptions={["SPORTS_EVENT", "QUIZ"]} gradeOptions={["Grade 1"]}
      onFilterChange={nothing} onSearchChange={nothing} onTypeChange={nothing} onGradeChange={nothing} onClear={nothing} {...patch} />,
  );

  it("offers a filter only when it can change something, in plain words", () => {
    const html = bar();
    expect(html).toContain("Sports event");
    expect(html).not.toContain("All grades");
  });

  it("is not there for a handful of events", () => {
    expect(bar({ tabs: [{ key: "ALL", label: "All", count: 4 }] })).toBe("");
  });
});

describe("where an event stands", () => {
  it.each([
    [{}, "Open to join", "success"],
    [{ eventWorkflowStatus: "ROUND_ACTIVE" }, "Rounds running", "brand"],
    [{ eventWorkflowStatus: "RESULTS_DRAFT" }, "Results to publish", "warning"],
    [finished, "Finished", "neutral"],
    [{ lifecycleStatus: "CANCELLED" }, "Cancelled", "danger"],
  ])("%j is '%s'", (patch, label, tone) => {
    expect(eventBadge(event(patch))).toEqual({ label, tone });
  });
});

describe("a student's event", () => {
  const card = (patch) => draw(<StudentEventCard event={event(patch)} onJoin={nothing} onWithdraw={nothing} onCertificate={nothing} />);

  it("says when and where, and offers one thing to do", () => {
    const html = card({ canRequest: true });
    expect(words(html)).toMatch(/10:00 AM · School ground/);
    expect(words(html)).toMatch(/Open to join/);
    expect(actions(html)).toEqual(["Badminton under 20", "Join event"]);
  });

  it("offers results and the certificate once it is over, and leaves the finished ones plain", () => {
    const html = card({ ...finished, participationStatus: "APPROVED" });
    expect(html).toContain("badge-neutral");
    expect(actions(html)).toEqual(["Badminton under 20", "See results", "My certificate"]);
    expect(linkTo(html, "See results")).toBe("/student/events/e1?tab=results");
  });

  it("keeps Withdraw away from the main button", () => {
    const html = card({ participationStatus: "APPROVED", canWithdraw: true });
    expect(words(html)).toMatch(/You joined/);
    expect(actions(html)).not.toContain("Withdraw");
    expect(html).toContain('aria-label="More for Badminton under 20"');
  });
});

describe("an invitation nobody can answer any more", () => {
  const card = (patch) => draw(<InvitedEventCard event={event({ schoolInvitationStatus: "PENDING", schoolCount: 2, studentCount: 9, ...patch })} onAnswer={nothing} onLeave={nothing} onToggleSelf={nothing} />);

  it("is told in full while the school can still join, and in one line afterwards", () => {
    expect(words(card())).toMatch(/Singles and doubles.*2 schools and 9 students in all/);
    const missed = words(card({ registrationDeadline: days(-3), date: days(-1), eventWorkflowStatus: "ROUND_ACTIVE" }));
    expect(missed).toContain("Missed");
    expect(missed).not.toMatch(/Singles and doubles|in all/);
  });
});

describe("an event the school or an organiser runs", () => {
  const card = (patch, props) => draw(<OwnedEventCard event={event(patch)} manageHref={(id, tab) => `/school/events/${id}/manage?tab=${tab}`} onEdit={nothing} onRegistration={nothing} onCancel={nothing} onRestore={nothing} onDelete={nothing} {...props} />);

  it("has one button and the rest behind More", () => {
    const html = card({ enrolled: 1 });
    expect(actions(html)).toEqual(["Badminton under 20", "Manage event", ""]);
    expect(words(html)).toMatch(/1 student joined/);
  });

  it("says what is next only while there is something to do", () => {
    expect(words(card({ eventWorkflowStatus: "ROUND_ACTIVE" }))).toMatch(/Next: /);
    const over = words(card(finished));
    expect(over).toMatch(/Finished/);
    expect(over).not.toMatch(/Next: /);
  });

  it("shows an organiser why Praavyo sent it back, and how to answer", () => {
    const html = card({ status: "REJECTED", reviewReason: "Please add the place." }, { isOrganizer: true });
    expect(words(html)).toMatch(/Please add the place\./);
    expect(buttonOf(html, "Correct and send again")).toBeTruthy();
    expect(actions(html)).not.toContain("Manage event");
  });

  it("offers for each stage only what can be done then", () => {
    const options = (patch, props) => ownedEventOptions(event(patch), { isOrganizer: false, ...props }).filter(Boolean).map(({ label }) => label);
    expect(options({})).toEqual(["Edit", "Cancel event"]);
    expect(options({}, { isOrganizer: true })).toEqual(["Edit", "Stop joining", "Cancel event"]);
    expect(options({ lifecycleStatus: "CANCELLED" })).toContain("Restore");
    expect(options(finished)).not.toContain("Edit");
  });
});

describe("an event Praavyo or an organisation runs, for a school", () => {
  const card = (patch) => draw(<InvitedEventCard event={event({ eventScope: "PLATFORM", schoolCount: 1, studentCount: 1, ...patch })} busy={false} onAnswer={nothing} onLeave={nothing} onToggleSelf={nothing} />);

  it("asks for an answer while there is time", () => {
    const html = card({});
    expect(words(html)).toMatch(/Singles and doubles\./);
    expect(actions(html).slice(-2)).toEqual(["Join event", "Decline"]);
  });

  it("says once that it was missed", () => {
    const text = words(card(finished));
    expect(text).toMatch(/Missed/);
    expect(text).not.toMatch(/Now:|closed|expired|Published/i);
    // How many others went says nothing to a school that was not there.
    expect(text).not.toMatch(/1 school and 1 student/);
  });

  it("goes straight to adding students once it is joined", () => {
    const html = card({ schoolInvitationStatus: "APPROVED", myParticipation: { studentCount: 3 } });
    expect(linkTo(html, "Add students")).toBe("/school/events/e1/manage?tab=registrations");
    expect(words(html)).toMatch(/3 students from your school/);
    expect(words(html)).toMatch(/Students can also join by themselves/);
  });
});

describe("a teacher's event", () => {
  it("offers to manage only the events the school gave them, and says nothing extra for the others", () => {
    const given = draw(<TeacherEventCard event={event({ canManage: true, studentCount: 2 })} rounds={[]} />);
    expect(linkTo(given, "Manage event")).toBe("/school/events/e1/manage");
    const other = draw(<TeacherEventCard event={event({ canManage: false, ...finished })} rounds={[]} />);
    expect(actions(other)).toEqual([]);
    expect(words(other)).not.toMatch(/Next:|Your school runs|certificates/);
  });

  it("is not among the live ones once it is cancelled", () => {
    expect(statusKey(event({}))).toBe("registration-open");
    expect(statusKey(event({ eventWorkflowStatus: "ROUND_ACTIVE" }))).toBe("live");
    expect(statusKey(event({ lifecycleStatus: "CANCELLED" }))).toBe("completed");
    expect(statusKey(event({ lifecycleStatus: "CANCELLED", eventWorkflowStatus: "ROUND_ACTIVE" }))).toBe("completed");
  });
});

describe("an event in Super Admin", () => {
  const card = (patch) => draw(<AdminEventCard event={event({ eventScope: "PLATFORM", schoolCount: 1, studentCount: 1, ...patch })} />);

  it("has one main button for each state", () => {
    expect(actions(card({}))).toEqual(["Badminton under 20", "Manage event", ""]);
    expect(linkTo(card({ status: "PENDING", ownerType: "ORGANIZER" }), "Review")).toBe("/admin/dashboard?tab=approvals");
    expect(buttonOf(card({ lifecycleStatus: "CANCELLED" }), "Restore event")).toBeTruthy();
  });

  it("counts in good English, and leaves out what is zero", () => {
    expect(words(card({ pendingEntryCount: 0 }))).toMatch(/1 student from 1 school\b(?!.*waiting)/);
  });

  it("says that a rejected event went back to its organiser, who has the next step", () => {
    const text = words(card({ status: "REJECTED", ownerType: "ORGANIZER", eventWorkflowStatus: "DRAFT" }));
    expect(text).toMatch(/Sent back/);
    expect(text).not.toMatch(/Draft|Next:/);
  });
});

describe("an event's own page", () => {
  const capacityInfo = { filled: 3, total: 40, pending: 0, schoolCount: 0 };
  const tabs = (role, patch) => draw(<ManagementTabs requests={{ APPROVED: [{}, {}, {}] }} capacityInfo={capacityInfo} event={event({ eventScope: "SCHOOL", ...patch })} currentUserRole={role} activeTab="overview" setActiveTab={nothing} onEdit={nothing} onArchive={nothing} />);

  it("does not count the students twice", () => {
    const header = words(draw(<EventInfoHeader event={event({})} capacityInfo={capacityInfo} />));
    expect(header).toMatch(/3 of 40 students/);
    expect(words(tabs("SCHOOL_ADMIN"))).not.toMatch(/Students joined/);
  });

  it("does not show a student who else runs it when nobody is named", () => {
    const panel = (props) => draw(<EventManagersPanel event={event({ assignedMentors: [] })} {...props} />);
    expect(panel({ canEdit: false })).toBe("");
    expect(words(panel({ canEdit: true }))).toMatch(/Teachers managing this event/);
  });
});
