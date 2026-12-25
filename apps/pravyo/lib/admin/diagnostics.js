import { formatDateTime } from "@/lib/shared/nepaliDate";

/** Where live updates go. A test is sent to every one of them. */
export const TEST_CHANNELS = [
  ["student-notifications", "Student notices"],
  ["school-notifications", "School notices"],
  ["public-feed", "Public feed"],
  ["admin-diagnostics", "Super Admin"],
];

/**
 * What is checked. `ok` is null while that is not known yet, and `about` says
 * what is wrong. `link`: how this page's own live connection is doing.
 */
export function healthChecks({ database, realtime = {} }, link) {
  const failure = (name) => realtime.lastErrors?.[name]?.message;
  const connecting = !link || link === "connecting";
  return [
    { name: "Database", ok: Boolean(database?.connected), about: "It does not answer." },
    { name: "Live updates", ok: connecting ? null : link === "connected", about: "This page lost its connection. It keeps trying." },
    { name: "Sending updates", ok: !failure("redisPublish"), about: `Last failure: ${failure("redisPublish")}` },
    { name: "Receiving updates", ok: !failure("redisPoll"), about: `Last failure: ${failure("redisPoll")}` },
  ];
}

/** Names and values for whoever looks after the server. */
export function technicalFacts({ generatedAt, realtime = {}, notifications = {}, publicEvents = {} }, calendar) {
  const counters = realtime.counters || {};
  return [
    ["Checked", formatDateTime(generatedAt, calendar)],
    ["Provider", realtime.provider],
    ["Redis", realtime.redisConfigured ? "Set up" : "Not set up"],
    ["Server", realtime.instanceId],
    ["Updates sent", counters.localPublished],
    ["Redis sent", counters.redisPublishAttempts],
    ["Not sent", counters.redisPublishFailures],
    ["Redis read", counters.redisPollAttempts],
    ["Not read", counters.redisPollFailures],
    ["Received", counters.redisEventsReceived],
    ["Praavyo notices", notifications.platformNoticeCount],
    ["Student notices", notifications.studentNoticeCount],
    ["Event notices", notifications.eventNoticeCount],
    ["Public events", publicEvents.publicEventCount],
  ];
}
