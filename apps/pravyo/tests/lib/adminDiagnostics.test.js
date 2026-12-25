/** Super Admin → Diagnostics: one line per check, and an explanation only where something is wrong. */
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));

import AdminDiagnosticsPanel, { HealthChecks, LiveTest } from "@/components/admin/AdminDiagnosticsPanel";
import { TEST_CHANNELS, healthChecks, technicalFacts } from "@/lib/admin/diagnostics";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

const none = { redisPublish: null, redisPoll: null };
const report = (realtime) => ({
  generatedAt: new Date(2026, 11, 25, 14, 14).toISOString(),
  database: { connected: true },
  realtime: {
    provider: "in-memory", redisConfigured: false, instanceId: "instance-1", lastErrors: none,
    counters: { localPublished: 4, redisPublishAttempts: 0, redisPublishFailures: 0, redisPollAttempts: 0, redisPollFailures: 0, redisEventsReceived: 0 },
    ...realtime,
  },
  notifications: { platformNoticeCount: 3, studentNoticeCount: 0, eventNoticeCount: 5 },
  publicEvents: { publicEventCount: 8 },
});
const checked = (realtime, link = "connected") => words(draw(<HealthChecks checks={healthChecks(report(realtime), link)} />));

describe("the checks", () => {
  it("are one short line each while everything works", () => {
    expect(checked()).toBe("Database Working Live updates Working Sending updates Working Receiving updates Working");
  });

  it("explain only what is wrong", () => {
    const text = checked({ lastErrors: { ...none, redisPublish: { message: "timed out" } } });
    expect(text).toContain("Sending updates Last failure: timed out Attention");
    expect(text).toContain("Receiving updates Working");
  });

  it("do not call it a fault while the page is still connecting", () => {
    expect(checked({}, "")).toContain("Live updates Connecting…");
    expect(checked({}, "connecting")).not.toContain("Attention");
    expect(checked({}, "retrying")).toContain("Live updates This page lost its connection. It keeps trying. Attention");
  });
});

describe("the test of live updates", () => {
  const drawn = (props) => draw(<LiveTest stage="" received={{}} calendar="AD" onTest={() => {}} {...props} />);

  it("is one button for every place at once", () => {
    const html = drawn();
    expect(actions(html)).toEqual(["Send a test"]);
    expect(html).not.toContain("<input");
    TEST_CHANNELS.forEach(([, name]) => expect(words(html)).toContain(name));
  });

  it("says where the test arrived, and where it did not", () => {
    const received = { "public-feed": new Date(2026, 11, 25, 14, 14).toISOString() };
    expect(words(drawn({ stage: "waiting", received }))).toMatch(/Public feed Received 02:14 PM/);
    expect(words(drawn({ stage: "waiting", received }))).toMatch(/Student notices Waiting…/);
    expect(buttonOf(drawn({ stage: "waiting", received }), "Testing…").disabled).toBe(true);
    expect(words(drawn({ stage: "over", received }))).toMatch(/Student notices Did not arrive/);
  });
});

it("keeps the technical numbers folded and leaves zeros out", () => {
  const facts = Object.fromEntries(technicalFacts(report(), "AD").filter(([, value]) => value));
  expect(facts).toEqual({ Checked: "Dec 25, 2026, 02:14 PM", Provider: "in-memory", Redis: "Not set up", Server: "instance-1", "Updates sent": 4, "Praavyo notices": 3, "Event notices": 5, "Public events": 8 });
});

it("has its name and Refresh on one line, and no second heading above it", () => {
  const html = draw(<AdminDiagnosticsPanel />);
  expect(words(/<h1.*?<\/h1>/s.exec(html)[0])).toBe("Diagnostics");
  expect(html).toContain('aria-label="Refresh"');
  expect(words(html)).not.toMatch(/Internal QA|Event ID/);
});
