import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import { hashIssuerToken, notifyStudentOfDecision } from "@/lib/portfolio/portfolioVerification";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

// The open request behind an emailed link, or a 404 that says nothing more.
async function findByToken(token) {
  if (!TOKEN_PATTERN.test(String(token || ""))) throw new APIError("This link is not valid", 404, "NOT_FOUND");
  const entry = await PortfolioEntry.findOne({
    "verification.tokenHash": hashIssuerToken(token),
    "verification.method": "ISSUER_EMAIL",
    isDeleted: { $ne: true },
  });
  if (!entry) throw new APIError("This link is not valid", 404, "NOT_FOUND");
  return entry;
}

async function ownerOf(entry) {
  if (entry.ownerType === "STUDENT") {
    const student = await Student.findById(entry.student).select("_id name school").lean();
    return { name: student?.name || "", student };
  }
  const teacher = await Teacher.findById(entry.teacher).select("name").lean();
  return { name: teacher?.name || "" };
}

async function limitByIp(request) {
  const ip = String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const limit = await applyRateLimit({ key: `portfolio-issuer:${ip}`, windowMs: 10 * 60 * 1000, max: 60 });
  if (!limit.ok) throw new APIError("Too many attempts. Try again in a few minutes.", 429, "RATE_LIMITED");
}

/**
 * The organisation's side of an emailed request. Public: the link's secret is
 * the credential (only its hash is stored, and it expires).
 * GET — what is being asked. POST — { decision: "VERIFY" | "DECLINE", name, note }.
 */
export const GET = defineRoute({ roles: null, errorMessage: "Failed to open the request" }, async ({ request, params }) => {
  await limitByIp(request);
  const entry = await findByToken(params.token);
  const verification = entry.verification;
  const expired = verification.status === "REQUESTED" && verification.tokenExpiresAt && verification.tokenExpiresAt < new Date();
  const owner = await ownerOf(entry);
  return successResponse(200, "Request loaded", {
    status: expired ? "EXPIRED" : verification.status,
    ownerName: owner.name,
    issuerName: verification.issuerName || "",
    entry: {
      kind: entry.kind,
      customKind: entry.customKind || "",
      title: entry.title,
      organisation: entry.organisation || "",
      description: entry.description || "",
      startDate: entry.startDate || null,
      endDate: entry.endDate || null,
      link: entry.link || "",
    },
    decidedByName: verification.decidedByName || "",
  });
});

export const POST = defineRoute({ roles: null, errorMessage: "Failed to save your answer" }, async ({ request, params }) => {
  await limitByIp(request);
  const entry = await findByToken(params.token);
  const verification = entry.verification;
  if (verification.status !== "REQUESTED") throw new APIError("This request has already been answered", 409, "ALREADY_DECIDED");
  if (verification.tokenExpiresAt && verification.tokenExpiresAt < new Date()) {
    throw new APIError("This link has expired. Ask the person to send a new request.", 410, "EXPIRED");
  }

  const body = (await request.json().catch(() => null)) || {};
  const decision = String(body.decision || "").toUpperCase();
  if (!["VERIFY", "DECLINE"].includes(decision)) throw new APIError("Choose confirm or decline", 400, "VALIDATION_ERROR");
  const name = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const verified = decision === "VERIFY";
  const byName = [name, verification.issuerName].filter(Boolean).join(", ") || verification.issuerEmail;

  verification.status = verified ? "VERIFIED" : "DECLINED";
  verification.decidedAt = new Date();
  verification.decidedByName = byName.slice(0, 200);
  verification.note = String(body.note || "").replace(/\s+/g, " ").trim().slice(0, 300);
  // Answered: the link stops working for any further change.
  verification.tokenExpiresAt = new Date();
  await entry.save();

  const owner = await ownerOf(entry);
  if (owner.student) await notifyStudentOfDecision(owner.student, entry, { verified, byName });
  return successResponse(200, verified ? "Thank you. The record is confirmed." : "Thank you. The record is marked as not confirmed.", {
    status: verification.status,
  });
});
