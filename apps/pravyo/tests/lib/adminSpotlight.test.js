/** Super Admin → School Spotlight: which schools stand on Praavyo's own pages. */
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));
jest.mock("@/components/notifications/NotificationSystem", () => ({ useNotification: () => ({ success: jest.fn(), error: jest.fn() }) }));

import { SpotlightRow } from "@/components/admin/SchoolPromotionManager";
import { spotlightChange, spotlightRows } from "@/lib/admin/spotlight";
import { draw, words } from "../helpers/drawnScreen";

const school = (id, name) => ({ id, name, location: "", province: "Gandaki", district: "Kaski", email: `${id}@school.example`, principalName: "Asha Rai", status: "APPROVED" });
const record = (id, schoolId, patch) => ({ id, school: { id: schoolId }, placement: "HOME_SPOTLIGHT", status: "ACTIVE", priority: "STANDARD", impressionCount: 0, clickCount: 0, destinationUrl: "https://himal.example", notes: "Asked in May", updatedAt: "2026-12-01T00:00:00Z", ...patch });
const data = {
  schools: [school("s1", "Annapurna School"), school("s2", "Himal Academy"), school("s3", "Koshi School")],
  promotions: [record("p1", "s3"), record("p2", "s2", { status: "PAUSED" }), record("p3", "s2", { placement: "SCHOOLS_SPOTLIGHT" })],
};
const rows = (placement = "HOME_SPOTLIGHT", ...more) => spotlightRows(data, placement, ...more);
const rowOf = (id, ...more) => rows(...more).find((row) => row.id === id);

describe("the schools of one page", () => {
  it("stand with those shown there first", () => {
    expect(rows().map(({ name, shown }) => [name, shown])).toEqual([["Koshi School", true], ["Annapurna School", false], ["Himal Academy", false]]);
    expect(rows("SCHOOLS_SPOTLIGHT").map(({ id, shown }) => [id, shown])).toEqual([["s2", true], ["s1", false], ["s3", false]]);
  });

  it("follow the newest of a school's records", () => {
    const older = { ...data, promotions: [record("p0", "s3", { status: "PAUSED", updatedAt: "2026-11-01T00:00:00Z" }), ...data.promotions] };
    expect(spotlightRows(older, "HOME_SPOTLIGHT").find(({ id }) => id === "s3").shown).toBe(true);
  });

  it("stay where they are when one is switched, so the next tap is not on another school", () => {
    const saved = [record("p1", "s3", { status: "PAUSED", updatedAt: "2026-12-20T00:00:00Z" })];
    expect(rows("HOME_SPOTLIGHT", saved).map(({ id, shown }) => [id, shown])).toEqual([["s3", false], ["s1", false], ["s2", false]]);
  });
});

describe("a choice for one school", () => {
  const change = (id, wanted) => spotlightChange(rowOf(id), "HOME_SPOTLIGHT", wanted);

  it("starts a record the first time", () => {
    expect(change("s1", { shown: true }).request).toEqual(["POST", "/api/admin/school-promotions", { school: "s1", placement: "HOME_SPOTLIGHT", status: "ACTIVE", priority: "STANDARD", destinationUrl: "", notes: "" }]);
  });

  it("keeps what else the record holds", () => {
    expect(change("s3", { often: true }).request).toEqual(["PATCH", "/api/admin/school-promotions/p1", { school: "s3", placement: "HOME_SPOTLIGHT", status: "ACTIVE", priority: "PREMIUM", destinationUrl: "https://himal.example", notes: "Asked in May" }]);
  });

  it("ends the extra turns when a school is switched off", () => {
    const often = spotlightRows({ ...data, promotions: [record("p1", "s3", { priority: "PREMIUM" })] }, "HOME_SPOTLIGHT")[0];
    expect(often.often).toBe(true);
    expect(spotlightChange(often, "HOME_SPOTLIGHT", { shown: false }).request[2]).toMatchObject({ status: "PAUSED", priority: "STANDARD" });
  });

  it("says in words what happened", () => {
    expect(change("s1", { shown: true }).done).toBe("Annapurna School is shown on the home page");
    expect(change("s3", { shown: false }).done).toBe("Koshi School is not shown on the home page any more");
    expect(change("s3", { often: true }).done).toBe("Koshi School is shown more often");
    expect(change("s3", { often: false }).done).toBe("Koshi School is shown as often as others");
  });
});

describe("a school's row", () => {
  const drawn = (row) => draw(<ul><SpotlightRow row={row} onChange={() => {}} /></ul>);

  it("has its name, its place and one switch, and no code or address", () => {
    const html = drawn(rowOf("s1"));
    expect(words(html)).toBe("Annapurna School Kaski Not shown");
    expect(html).toContain('aria-checked="false"');
    expect(html).not.toContain("Options for");
  });

  it("counts views and clicks only when there are some, and says who is shown more often", () => {
    const seen = spotlightRows({ ...data, promotions: [record("p1", "s3", { priority: "PREMIUM", impressionCount: 1840, clickCount: 1 })] }, "HOME_SPOTLIGHT")[0];
    expect(words(drawn(seen))).toBe("Koshi School Kaski · 1,840 views, 1 click · shown more often Shown");
    expect(drawn(seen)).toContain('aria-label="Options for Koshi School"');
    expect(words(drawn(rowOf("s3")))).toBe("Koshi School Kaski Shown");
  });
});
