jest.mock("@pravyo/db/models/RetiredCertificateCode", () => ({
  __esModule: true,
  default: { updateOne: jest.fn(async () => ({})), countDocuments: jest.fn(), aggregate: jest.fn(async () => []), findOne: jest.fn() },
}));
jest.mock("@/lib/events/eventRoundAccess", () => ({ canManageEventRounds: jest.fn(() => true) }));

import RetiredCertificateCode from "@pravyo/db/models/RetiredCertificateCode";
import { canManageEventRounds } from "@/lib/events/eventRoundAccess";
import {
  buildReissuedCertificateCode,
  canManageCertificate,
  planRepublishedCertificates,
  reissueCertificate,
  revokeCertificate,
} from "@/lib/events/certificateRevocation";
import { getActiveCertificateFilter, isActiveCertificateRecord } from "@/lib/events/certificates";

const ID = "507f1f77bcf86cd799be3c57";
const doc = (fields) => ({ _id: ID, certificateCode: "EGT-2026-BE3C57", certificateUrl: `/certificates/${ID}`, save: jest.fn(async () => {}), ...fields });

beforeEach(() => jest.clearAllMocks());

describe("revoked certificates never count as issued", () => {
  it("is excluded by the shared filter and record check", () => {
    expect(getActiveCertificateFilter().certificateRevokedAt).toBeNull();
    const issued = { certificateIssuedAt: new Date(), certificateUrl: "/c/1", certificateState: "CERTIFICATE_ACTIVE" };
    expect(isActiveCertificateRecord(issued)).toBe(true);
    expect(isActiveCertificateRecord({ ...issued, certificateRevokedAt: new Date() })).toBe(false);
  });
});

describe("revoke and reissue", () => {
  it("gives a reissue a new code, not the same id-and-year code", () => {
    expect(buildReissuedCertificateCode(ID, new Date("2026-05-01"), 1)).toBe("EGT-2026-BE3C57-R1");
    expect(buildReissuedCertificateCode(ID, new Date("2026-05-01"), 2)).toBe("EGT-2026-BE3C57-R2");
  });

  it("revokes an issued certificate and records its code as REVOKED", async () => {
    const achievement = doc({ certificateIssuedAt: new Date(), certificateRecipientName: "Sita" });
    await revokeCertificate(achievement, { reason: "Wrong student", actor: { id: "u1", role: "SUPER_ADMIN" } });
    expect(achievement.certificateRevokedAt).toBeInstanceOf(Date);
    expect(RetiredCertificateCode.updateOne).toHaveBeenCalledWith(
      { code: "EGT-2026-BE3C57" },
      expect.objectContaining({ $set: expect.objectContaining({ kind: "REVOKED", reason: "Wrong student" }) }),
      { upsert: true }
    );
    await expect(revokeCertificate(achievement, { reason: "again" })).rejects.toMatchObject({ status: 409 });
  });

  it("reissues with a new code, retires the old one as REPLACED and clears the revoke", async () => {
    RetiredCertificateCode.countDocuments.mockResolvedValue(1);
    const achievement = doc({ certificateIssuedAt: new Date("2026-01-01"), certificateRevokedAt: new Date(), certificateRevokedReason: "x" });
    await reissueCertificate(achievement, { reason: "Name corrected", actor: { id: "u1", role: "SUPER_ADMIN" } });
    expect(RetiredCertificateCode.updateOne.mock.calls[0][1].$set.kind).toBe("REPLACED");
    expect(achievement.certificateCode).toMatch(/^EGT-\d{4}-BE3C57-R1$/);
    expect(achievement.certificateRevokedAt).toBeNull();
  });

  it("refuses to revoke a certificate that was never issued", async () => {
    await expect(revokeCertificate(doc({ certificateIssuedAt: null }), { reason: "x" })).rejects.toMatchObject({ status: 400 });
  });
});

describe("who may change a certificate", () => {
  it("lets Praavyo do anything, event managers their events, schools their programs, and nobody else trainings", () => {
    expect(canManageCertificate({ user: { role: "SUPER_ADMIN" } }, { training: "t1" })).toBe(true);
    expect(canManageCertificate({ user: { role: "SCHOOL_ADMIN", id: "s1" } }, { training: "t1", school: "s1" })).toBe(false);
    expect(canManageCertificate({ user: { role: "SCHOOL_ADMIN", id: "s1" } }, { program: "p1", school: "s1" })).toBe(true);
    expect(canManageCertificate({ user: { role: "SCHOOL_ADMIN", id: "s2" } }, { program: "p1", school: "s1" })).toBe(false);
    canManageEventRounds.mockReturnValueOnce(false);
    expect(canManageCertificate({ user: { role: "TEACHER", id: "t9" } }, { event: { _id: "e1" } })).toBe(false);
  });
});

describe("republishing corrected results", () => {
  const existing = (fields) => ({ _id: ID, certificateCode: "EGT-2026-BE3C57", placement: "FIRST", certificateIssuedAt: new Date(), ...fields });

  it("gives a changed placement a new code and replaces the old one", async () => {
    const next = [{ _id: ID, placement: "SECOND", certificateCode: "EGT-2026-BE3C57" }];
    const plan = await planRepublishedCertificates([existing()], next, { resultsPublished: true });
    expect(next[0].certificateCode).toMatch(/-R1$/);
    expect(next[0].issuedPlacement).toBe("SECOND");
    expect(plan.replaced).toHaveLength(1);
  });

  it("keeps the code when nothing printed changed", async () => {
    const next = [{ _id: ID, placement: "FIRST", certificateCode: "EGT-2026-BE3C57" }];
    const plan = await planRepublishedCertificates([existing()], next, { resultsPublished: true });
    expect(next[0].certificateCode).toBe("EGT-2026-BE3C57");
    expect(plan.replaced).toHaveLength(0);
  });

  it("remembers the printed placement through 'Reopen for correction' and acts on the next publish", async () => {
    // Reopen: back to draft. The placement printed (FIRST) is kept.
    const draft = [{ _id: ID, placement: "FIRST", certificateCode: "EGT-2026-BE3C57" }];
    await planRepublishedCertificates([existing()], draft, { resultsPublished: false });
    expect(draft[0].issuedPlacement).toBe("FIRST");

    // Fixed to SECOND and published: the old code is replaced.
    const stored = { ...draft[0], certificateIssuedAt: null };
    const published = [{ _id: ID, placement: "SECOND", certificateCode: "EGT-2026-BE3C57" }];
    const plan = await planRepublishedCertificates([stored], published, { resultsPublished: true });
    expect(published[0].certificateCode).toMatch(/-R1$/);
    expect(plan.replaced).toHaveLength(1);
  });

  it("revokes a winner removed from the results and keeps revoked certificates revoked", async () => {
    const removedRow = existing({ _id: "507f1f77bcf86cd799439099" });
    const revokedRow = existing({ certificateRevokedAt: new Date(), certificateRevokedReason: "Wrong student" });
    const next = [{ _id: ID, placement: "FIRST", certificateCode: "EGT-2026-BE3C57" }];
    const plan = await planRepublishedCertificates([removedRow, revokedRow], next, { resultsPublished: true });
    expect(plan.removed.map((row) => String(row._id))).toEqual(["507f1f77bcf86cd799439099"]);
    expect(next[0].certificateRevokedAt).toBe(revokedRow.certificateRevokedAt);
    expect(next[0].certificateState).toBe("CERTIFICATE_REVOKED");
  });
});
